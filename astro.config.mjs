// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://ugvalledelcauca.com',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/styleguide'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    // Nada de assets incrustados: scripts pequeños y subsets de fuentes salen como archivos.
    // Así la CSP no necesita 'unsafe-inline' en script-src ni data: en font-src
    // (el único script inline que queda es el anti-flash del tema, con hash fijo).
    build: { assetsInlineLimit: 0 },
  },
});
