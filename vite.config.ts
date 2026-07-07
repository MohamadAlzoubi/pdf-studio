import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Honour a PORT env var when set (e.g. tooling/preview), else Vite's default.
  server: { port: process.env.PORT ? Number(process.env.PORT) : undefined },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    // pdfjs ships an ESM worker that Vite should not try to pre-bundle.
    exclude: ['pdfjs-dist'],
  },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        // Split the heavy PDF libraries into their own cacheable chunks.
        manualChunks: {
          'pdf-lib': ['pdf-lib', '@pdf-lib/fontkit'],
          pdfjs: ['pdfjs-dist'],
          vendor: ['react', 'react-dom', 'zustand', 'zod', 'lucide-react'],
        },
      },
    },
  },
});
