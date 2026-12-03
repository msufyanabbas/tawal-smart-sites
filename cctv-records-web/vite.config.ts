import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Manually recreate __dirname for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const apiProxy = {
  target: 'http://localhost:3000',
  changeOrigin: true,
  bypass(req: { headers?: { accept?: string } }) {
    // Let browser page navigations / refreshes (Accept: text/html) be handled by
    // Vite's SPA fallback (index.html) instead of proxying them to NestJS without a JWT.
    if (req.headers?.accept?.includes('text/html')) {
      return '/index.html';
    }
  },
};

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/auth': apiProxy,
      '/sites': apiProxy,
      '/reports': apiProxy,
      '/users': apiProxy,
      '/serials': apiProxy,
      '/dashboard': apiProxy,
    },
  },
});