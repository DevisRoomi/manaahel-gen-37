import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://manaahel.my.id',
  output: 'static',
  build: {
    inlineStylesheets: 'auto',
  },
});
