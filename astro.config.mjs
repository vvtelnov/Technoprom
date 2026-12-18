// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // Домен ещё не утверждён: от него зависят canonical и sitemap.
  site: 'https://tehnoprom.info',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap()],
});
