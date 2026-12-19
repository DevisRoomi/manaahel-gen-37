import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://manaahel37.my.id',
  output: 'static',
  build: {
    inlineStylesheets: 'auto',
  },
});
