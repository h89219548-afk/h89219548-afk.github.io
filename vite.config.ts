import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '0.0.0.0', port: 5173, allowedHosts: ['.replit.dev', '.repl.co'] },
  preview: { host: '0.0.0.0', port: 4173 },
});
