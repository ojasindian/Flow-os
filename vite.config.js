import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'www',
    emptyOutDir: true,
    rollupOptions: {
      external: (id) => id.startsWith('https://') || id.startsWith('http://'),
    },
  },
});
