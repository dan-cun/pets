import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  if (mode === 'android') {
    const base = env.VITE_API_BASE;
    if (!base || !/^https?:\/\//.test(base)) throw new Error('Android 构建需要绝对 VITE_API_BASE，请配置 web/.env.android。');
    const url = new URL(base);
    if (url.username || url.password || url.search || url.hash) throw new Error('VITE_API_BASE 不能包含凭据、查询参数或片段。');
    if (url.protocol !== 'https:' && process.env.ANDROID_ALLOW_HTTP !== 'true') throw new Error('Android 默认要求 HTTPS；局域网调试需显式设置 ANDROID_ALLOW_HTTP=true。');
  }
  return {
  // 子路径部署（如 https://host/baybridge/）由 --mode h5prod 启用；APK 与本地开发用根路径
  base: mode === 'android' ? '/' : env.VITE_BASE_PATH || (mode === 'h5prod' ? '/baybridge/' : '/'),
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
    outDir: mode === 'android' ? 'dist-android' : mode === 'h5prod' ? 'dist-h5' : 'dist',
  },
  };
});
