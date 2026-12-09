import apiClient from "./client";
import type { ReportFilters, Site } from "@/types";
import type { PaginatedResponse } from "./sites";

const clean = (obj: object): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v !== undefined && v !== null && v !== "") out[k] = String(v);
  }
  return out;
};

export interface ListReportSitesFilters extends ReportFilters {
  page?: number;
  limit?: number;
}

export const listReportSites = async (
  filters: ListReportSitesFilters,
): Promise<PaginatedResponse<Site>> => {
  const { data } = await apiClient.get<PaginatedResponse<Site> | Site[]>(
    "/reports/sites",
    {
      params: clean(filters),
    },
  );
  // The backend returns a plain array when no pagination params are passed
  // (for backward compatibility). Normalize it to the paginated shape the
  // web UI expects so callers can always rely on `data.data`.
  if (Array.isArray(data)) {
    return {
      data,
      total: data.length,
      page: 1,
      limit: data.length,
      totalPages: 1,
    };
  }
  return data;
};

// Triggers the file download. The browser dialog opens via a transient <a>.
export const downloadReportExcel = async (
  filters: ReportFilters,
): Promise<void> => {
  const response = await apiClient.post<Blob>(
    "/reports/generate",
    {},
    { params: clean(filters), responseType: "blob" },
  );
  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tawal-sites-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

/**
 * Downloads the per-site "Smart Tower Site RFP report" PowerPoint deck.
 *
 * `narrative` carries the Current Status / Next Action text the user typed in
 * the generate dialog; blank fields are omitted and the backend falls back to
 * text derived from the site's status.
 *
 * The backend picks the filename (it derives it from the site name), so we
 * read it back off Content-Disposition when the header is exposed and only
 * fall back to building one locally if it isn't.
 */
export const downloadSiteRfpReport = async (
  siteId: string,
  fallbackName?: string,
  narrative?: { currentStatus?: string; nextAction?: string },
): Promise<void> => {
  const params: Record<string, string> = {};
  if (narrative?.currentStatus?.trim())
    params.currentStatus = narrative.currentStatus.trim();
  if (narrative?.nextAction?.trim())
    params.nextAction = narrative.nextAction.trim();

  const response = await apiClient.get<Blob>(
    `/reports/sites/${siteId}/rfp`,
    { params, responseType: "blob" },
  );

  const disposition = String(
    response.headers?.["content-disposition"] ?? "",
  );
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const safeFallback = (fallbackName || "Site")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = match?.[1]
    ? decodeURIComponent(match[1])
    : `${safeFallback || "Site"}_Site_RFP_Report.pptx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

/** Outcome of a bulk run, so the caller can warn about partial failures. */
export interface BulkRfpResult {
  generated: number;
  failed: number;
}

/**
 * Generates an RFP deck for each selected site and downloads them as one .zip.
 *
 * POST rather than GET because the site ids travel in the body — a selection
 * of 25 would otherwise overflow practical URL length limits. The archive can
 * be large and each deck is built server-side, so the caller should expect
 * this to take appreciably longer than a single report.
 */
export const downloadBulkSiteRfpReports = async (
  siteIds: string[],
  narrative?: { currentStatus?: string; nextAction?: string },
): Promise<BulkRfpResult> => {
  const body: Record<string, unknown> = { siteIds };
  if (narrative?.currentStatus?.trim())
    body.currentStatus = narrative.currentStatus.trim();
  if (narrative?.nextAction?.trim())
    body.nextAction = narrative.nextAction.trim();

  const response = await apiClient.post<Blob>(
    "/reports/sites/rfp/bulk",
    body,
    { responseType: "blob" },
  );

  const disposition = String(response.headers?.["content-disposition"] ?? "");
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);

  const blob = new Blob([response.data], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = match?.[1]
    ? decodeURIComponent(match[1])
    : `Site_RFP_Reports_${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  // The body is the archive, so the server reports counts in headers.
  const generated = Number(response.headers?.["x-reports-generated"]);
  const failed = Number(response.headers?.["x-reports-failed"]);
  return {
    generated: Number.isFinite(generated) ? generated : siteIds.length,
    failed: Number.isFinite(failed) ? failed : 0,
  };
};

/**
 * Downloads the per-site Word document (.docx) based on the RMS Site I&C Checklist template.
 */
export const downloadSiteWordReport = async (
  siteId: string,
  fallbackName?: string,
): Promise<void> => {
  const response = await apiClient.get<Blob>(
    `/reports/sites/${siteId}/word`,
    { responseType: "blob" },
  );

  const disposition = String(
    response.headers?.["content-disposition"] ?? "",
  );
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const safeFallback = (fallbackName || "Site")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = match?.[1]
    ? decodeURIComponent(match[1])
    : `${safeFallback || "Site"}_IC_Checklist.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

/**
 * Downloads the per-site PDF document (.pdf) based on the RMS Site I&C Checklist template.
 */
export const downloadSitePdfReport = async (
  siteId: string,
  fallbackName?: string,
): Promise<void> => {
  const response = await apiClient.get<Blob>(
    `/reports/sites/${siteId}/pdf`,
    { responseType: "blob" },
  );

  const disposition = String(
    response.headers?.["content-disposition"] ?? "",
  );
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const safeFallback = (fallbackName || "Site")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const blob = new Blob([response.data], {
    type: "application/pdf",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = match?.[1]
    ? decodeURIComponent(match[1])
    : `${safeFallback || "Site"}_IC_Checklist.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

/** One row read from an uploaded "generate RFP for these sites" spreadsheet. */
export interface RfpMatchRow {
  row: number;
  stcId: string;
  tawalId: string;
}

export type RfpMatchStatus = "matched" | "mismatch" | "not_found" | "empty";

export interface RfpMatchResult {
  row?: number;
  stcId: string;
  tawalId: string;
  status: RfpMatchStatus;
  matchedBy?: "both" | "tawalId" | "stcId";
  site?: {
    _id: string;
    siteName: string;
    tawalId: string;
    region?: string;
    siteCity?: string;
    rmsScope?: string;
  };
  duplicateOfRow?: number;
  message?: string;
}

/** Asks the backend which site each uploaded row refers to. */
export const matchRfpSites = async (
  rows: RfpMatchRow[],
): Promise<RfpMatchResult[]> => {
  const { data } = await apiClient.post<RfpMatchResult[]>(
    "/reports/sites/rfp/match",
    { rows },
  );
  return data;
};
