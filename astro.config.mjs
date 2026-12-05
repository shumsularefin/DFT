// VERIFIED 2026-10-27 (spike). Astro 7: remark/rehype plugins go through unified() from
// @astrojs/markdown-remark; passing them directly under `markdown` is deprecated.
// KaTeX is rendered at build time as MathML (no client JS, no KaTeX CSS, no math fonts).
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// The Material Builder's scripts in public/dft-studio have no hash in their names, so a browser can keep an
// old vesta.js next to a new three.js chunk. boot.ts adds this hash of all of them to each script's URL.
function studioVersion(dir = 'public/dft-studio') {
  const hash = createHash('sha256');
  const walk = (d) =>
    readdirSync(d, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach((e) => {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else hash.update(p).update(readFileSync(p));
      });
  walk(dir);
  return hash.digest('hex').slice(0, 12);
}

/**
 * RDKit's Emscripten build calls require('node:fs') and require('node:crypto') only when it runs under Node. In the
 * browser worker those branches never run, so they resolve to an empty module instead of Vite's warning about
 * externalized Node modules.
 */
function rdkitNodeStub() {
  const id = '\0rdkit-node-stub';
  return {
    name: 'rdkit-node-stub',
    enforce: 'pre',
    resolveId(source, importer) {
      if ((source === 'node:fs' || source === 'node:crypto') && importer && importer.includes('@rdkit/rdkit'))
        return id;
      return null;
    },
    load(loaded) {
      return loaded === id ? 'export default {};' : null;
    },
  };
}

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL ?? 'https://example.invalid',
  trailingSlash: 'always',
  // D-131: fetch a page when the pointer rests on its link, so the next page opens at once
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  build: { format: 'directory' },
  // Demo pages (/design/ and everything under it), the offline fallback and the /dft-studio/ redirect stub stay out
  // of the sitemap; the old pattern only matched /design/ itself, so the nine demo pages under it were listed.
  integrations: [
    react(),
    mdx(),
    sitemap({ filter: (page) => !/\/(design|offline|dft-studio)\//.test(new URL(page).pathname) }),
  ],
  vite: {
    define: { __STUDIO_VERSION__: JSON.stringify(studioVersion()) },
    plugins: [rdkitNodeStub()],
    worker: { plugins: () => [rdkitNodeStub()] },
    // three.js is one lazily loaded chunk of about 550 kB (140 kB gzipped); the page budgets in
    // scripts/build/budgets.json, checked by `npm run size`, are the real limit, so Vite's generic warning is moved
    // just above it.
    build: { chunkSizeWarningLimit: 600 },
  },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, { output: 'mathml' }]],
    }),
  },
});
