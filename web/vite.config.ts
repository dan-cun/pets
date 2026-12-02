import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  // 子路径部署（如 https://host/baybridge/）由 --mode h5prod 启用；APK 与本地开发用根路径
  base: process.env.VITE_BASE_PATH || (mode === 'h5prod' ? '/baybridge/' : '/'),
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
  },
}));
