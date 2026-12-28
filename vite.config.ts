import { defineConfig } from 'vite';
// base './' : сборка работает из любой папки и с GitHub Pages
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
