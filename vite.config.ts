import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client',
  server: {
    port: 41001,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:42001',
        changeOrigin: true
      }
    }
  }
});
