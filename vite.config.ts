import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'IDENTITY_');
  const proxy = { '/api/identity': { target: env.IDENTITY_API_TARGET || 'http://127.0.0.1:8888', changeOrigin: true } };
  return {
    plugins: [react()],
    base: './',
    server: { proxy },
    preview: { proxy },
  };
});
