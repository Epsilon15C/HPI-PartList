import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(async ({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const plugins = [react(), tailwindcss()];
  // Only the local development server imports the database test adapter.
  if (command === 'serve' && !env.VITE_SUPABASE_URL) {
    const { localDevelopmentPlugin } = await import('./scripts/local-server.mjs');
    plugins.push(localDevelopmentPlugin());
  }
  return { plugins, server: { host: '127.0.0.1', port: 5173, strictPort: true } };
});
