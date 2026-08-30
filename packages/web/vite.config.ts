import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// On a Windows mount under WSL (/mnt/c/...) inotify gets no file events, so
// hot reload silently never fires — fall back to polling there.
export const onWindowsMount = process.cwd().startsWith('/mnt/');

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    watch: onWindowsMount ? { usePolling: true, interval: 400 } : undefined,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
