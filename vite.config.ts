import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base: './' ensures assets resolve cleanly inside Electron (file://) and web builds
export default defineConfig({
  base: './',
  plugins: [react()],
});
