import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const backend = process.env.API_TARGET || 'http://localhost:4000';
const proxy = { '/api': backend, '/uploads': backend };

export default defineConfig({
  plugins: [react()],

  esbuild: {
    jsx: 'automatic',
  },

  server: { proxy },
  preview: { proxy },

  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    css: true,
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
  },
});
