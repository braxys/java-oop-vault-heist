import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Satu sumber kebenaran: VAULT_SERVER_PORT dipakai backend (via PORT) dan proxy Vite.
const serverPort = process.env.VAULT_SERVER_PORT ?? process.env.PORT ?? '3001';
const target = `http://localhost:${serverPort}`;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Jangan gagal bila 5173 dipakai: Vite otomatis pindah ke port berikutnya
    // dan mencetak URL aslinya. Proxy tetap menunjuk ke backend yang benar.
    strictPort: false,
    watch: {
      // Folder artefak uji (profil Chrome, sandbox Java, hasil kompilasi) tidak
      // boleh memicu reload/HMR. Tanpa ini Chrome menulis ratusan file di
      // .verify/ dan Vite membanjiri log dengan "page reload".
      ignored: ['**/.verify/**', '**/sandbox/**', '**/engine/**/*.class', '**/dist/**'],
    },
    proxy: {
      '/api': {
        target,
        changeOrigin: true,
      },
      '/socket.io': {
        target,
        changeOrigin: true,
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          socket: ['socket.io-client'],
        },
      },
    },
  },
});
