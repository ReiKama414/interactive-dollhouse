import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// relative base so the built dist/ also works from a sub-path
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5173 },
});
