import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'www',
    emptyOutDir: true,
    rollupOptions: {
      external: (id) => /^https?:\\/\\//.test(id),
    },
  },
});
