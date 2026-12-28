import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The proxy keeps the browser on one origin, so the API needs no CORS.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
