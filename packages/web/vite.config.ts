import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// On a Windows mount under WSL (/mnt/c/...) inotify gets no file events, so
// hot reload silently never fires — fall back to polling there.
export const onWindowsMount = process.cwd().startsWith('/mnt/');

// The backend serves HTTPS (self-signed) by default; set HTTP_ONLY=1 to proxy to
// plain HTTP. `secure: false` accepts the self-signed cert in dev.
const apiHttps = process.env.HTTP_ONLY !== '1';
const apiTarget = process.env.API_TARGET ?? `${apiHttps ? 'https' : 'http'}://localhost:3000`;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    watch: onWindowsMount ? { usePolling: true, interval: 400 } : undefined,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true, secure: false },
    },
  },
});
