import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Dev server on 5174 (one of the CORS-allowed origins); /api is proxied to the backend so no CORS is needed locally.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY ?? 'http://localhost:4000',
        changeOrigin: true,
      },
      '/health': {
        target: process.env.VITE_API_PROXY ?? 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          mui: ['@mui/material', '@mui/icons-material'],
          react: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
});
