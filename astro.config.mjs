// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://rippleshe.cyou',
  devToolbar: { enabled: false },
  markdown: {
    shikiConfig: { theme: 'github-light' },
  },
  build: { format: 'directory' },
});
