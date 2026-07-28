import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// GitHub Pages serves a project site from a /<repo-name>/ subpath, so asset
// URLs need that prefix only for that specific deploy target.
export default defineConfig({
  base: process.env.GH_PAGES ? '/spatial-audio-mvp/' : '/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
