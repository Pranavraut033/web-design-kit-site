import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import publish from './src/publish.ts';
import { SITE_URL } from './src/lib/settings.ts';

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'ignore',   // the examples are folders, and 'never' refuses their addresses while developing
  build: { format: 'file' },   // about.html, which the host serves as /about
  // Spaces stay as they are written. Astro's own setting drops the space at a line break, also between a word and a link.
  compressHTML: false,
  integrations: [publish()],
  vite: { plugins: [tailwindcss()] },
});
