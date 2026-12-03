import axios, { AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';

// If VITE_API_BASE_URL is not provided, use relative URL ('') so Vite dev server proxy
// or production reverse proxy seamlessly forwards all API requests without CORS or firewall port blocks.
export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export const ACCESS_TOKEN_KEY = 'access_token';
export const REFRESH_TOKEN_KEY = 'refresh_token';
export const USER_KEY = 'auth_user';

// External logout hook — AuthProvider registers itself here so the interceptor
// can clear React state without importing the context (avoids a cycle).
let externalLogout: (() => void) | null = null;
export const setExternalLogout = (fn: () => void) => {
  externalLogout = fn;
};

export const isTokenExpiringSoon = (
  token: string,
  bufferSeconds = 30,
): boolean => {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64Url = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64Url.length % 4;
    const base64 = pad ? base64Url + '='.repeat(4 - pad) : base64Url;
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp !== 'number') return false;
    return Date.now() >= (payload.exp - bufferSeconds) * 1000;
  } catch {
    return true;
  }
};

let refreshInFlight: Promise<string | null> | null = null;

const performRefresh = async (): Promise<string | null> => {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return null;
  try {
    const { data } = await axios.post<{ access_token: string }>(
      `${API_BASE_URL}/auth/refresh`,
      { refresh_token: refreshToken },
    );
    localStorage.setItem(ACCESS_TOKEN_KEY, data.access_token);
    return data.access_token;
  } catch {
    return null;
  }
};

export const refreshAccessToken = (): Promise<string | null> => {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const url = config.url ?? '';
  const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh');
  let token = localStorage.getItem(ACCESS_TOKEN_KEY);

  if (!isAuthEndpoint && token && isTokenExpiringSoon(token)) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      token = refreshed;
    }
  }

  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetryableRequest extends AxiosRequestConfig {
  _retry?: boolean;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = (error.config ?? {}) as RetryableRequest;
    const url = originalRequest.url ?? '';

    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh');
    if (error.response?.status !== 401 || originalRequest._retry || isAuthEndpoint) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    // Coalesce parallel 401s so we only attempt one refresh round-trip.
    const newToken = await refreshAccessToken();

    if (!newToken) {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      externalLogout?.();
      return Promise.reject(error);
    }

    if (
      originalRequest.headers &&
      typeof (originalRequest.headers as any).set === 'function'
    ) {
      (originalRequest.headers as any).set('Authorization', `Bearer ${newToken}`);
    } else {
      originalRequest.headers = {
        ...(originalRequest.headers ?? {}),
        Authorization: `Bearer ${newToken}`,
      };
    }
    return apiClient(originalRequest);
  },
);

export default apiClient;
