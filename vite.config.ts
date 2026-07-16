import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' produces relative asset paths so the build works on GitHub Pages
// project sites regardless of the repository name.
export default defineConfig({
  base: './',
  plugins: [react()],
});
