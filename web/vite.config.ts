import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Żądania /api są przekazywane do backendu Kotlin.
// Adres backendu można zmienić zmienną VITE_API_PROXY_TARGET.
const apiTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': apiTarget,
    },
  },
});
