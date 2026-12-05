import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import react from '@vitejs/plugin-react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer, defineConfig, type Plugin } from 'vite';

// outfit-brand.woff2 is < 4 KB and gets base64-inlined directly into CSS by Vite.
const PRELOAD_FONT_BASES = ['geist-latin-subset', 'geist-mono-latin-subset'];

function getContentLastModifiedDate(rootDir: string): string {
  try {
    const gitDate = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'index.html', 'src'], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(gitDate)) return gitDate;
  } catch {
    // Fall back to current date when building outside a git checkout.
  }
  return new Date().toISOString().slice(0, 10);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Production build optimizer:
 * 1. Swaps the client entry from React dev bootstrap (`/src/main.tsx`) to the
 *    lightweight island entry (`/src/client.ts`).
 * 2. Pre-renders `<App />` into `<div id="root">` and injects unified `@graph`
 *    JSON-LD generated from `src/seo.ts` so structured data stays in sync.
 * 3. Preloads critical above-the-fold fonts and inlines the CSS directly into
 *    `<head>` to eliminate render-blocking stylesheet round-trips.
 * 4. Stamps `dist/sitemap.xml` `<lastmod>` with the build date.
 */
function staticSiteOptimizePlugin(): Plugin {
  return {
    name: 'maglane-static-optimize',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(
          /<script\s+type="module"\s+src="\/src\/main\.tsx"><\/script>/,
          '<script type="module" src="/src/client.ts"></script>'
        );
      },
    },
  };
}

function staticSitePostPlugin(): Plugin {
  let rootDir = process.cwd();
  let outDir = 'dist';
  let isBuild = false;

  return {
    name: 'maglane-static-post',
    apply: 'build',
    configResolved(config) {
      rootDir = config.root;
      outDir = config.build.outDir;
      isBuild = config.command === 'build';
    },
    transformIndexHtml: {
      order: 'post',
      async handler(html, ctx) {
        if (!isBuild || !ctx.bundle) return html;

        // 1. Pre-render <App /> and generate JSON-LD using Vite's SSR module loader.
        const ssrServer = await createServer({
          root: rootDir,
          configFile: false,
          logLevel: 'error',
          server: { middlewareMode: true, hmr: false, ws: false },
          appType: 'custom',
          plugins: [react()],
          resolve: {
            alias: {
              '@': path.resolve(rootDir, './src'),
            },
          },
        });

        let appHtml = '';
        let structuredDataJson = '';
        try {
          const appMod = (await ssrServer.ssrLoadModule('/src/App.tsx')) as {
            default: React.ComponentType;
          };
          const seoMod = (await ssrServer.ssrLoadModule('/src/seo.ts')) as {
            serializeStructuredData: () => string;
          };
          appHtml = renderToString(createElement(appMod.default));
          structuredDataJson = seoMod.serializeStructuredData();
        } finally {
          await ssrServer.close();
        }

        let output = html.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
        output = output.replace(
          '<!-- MAGLANE_JSONLD -->',
          `<script type="application/ld+json">${structuredDataJson}</script>`
        );

        // 2. Preload critical above-the-fold fonts and inline CSS into <head>.
        const preloadTags: string[] = [];
        const styleTags: string[] = [];

        for (const [fileName, item] of Object.entries(ctx.bundle)) {
          if (item.type !== 'asset') continue;

          if (
            fileName.endsWith('.woff2') &&
            PRELOAD_FONT_BASES.some((base) => path.basename(fileName).startsWith(`${base}-`) || path.basename(fileName) === `${base}.woff2`)
          ) {
            preloadTags.push(`<link rel="preload" href="/${fileName}" as="font" type="font/woff2" crossorigin />`);
          }

          if (fileName.endsWith('.css') && typeof item.source === 'string') {
            const hrefPattern = new RegExp(
              `<link\\s+rel="stylesheet"[^>]*href="/${escapeRegExp(fileName)}"[^>]*>\\s*`
            );
            if (hrefPattern.test(output)) {
              output = output.replace(hrefPattern, '');
              styleTags.push(`<style>${item.source.trim()}</style>`);
              delete ctx.bundle[fileName];
            }
          }
        }

        const headTags = [...preloadTags, ...styleTags];
        if (headTags.length > 0) {
          output = output.replace(/\n\s*<\/head>/, `\n    ${headTags.join('\n    ')}\n  </head>`);
        }

        return output;
      },
    },
    closeBundle() {
      if (!isBuild) return;
      const sitemapPath = path.resolve(rootDir, outDir, 'sitemap.xml');
      if (!fs.existsSync(sitemapPath)) return;
      const lastmod = getContentLastModifiedDate(rootDir);
      const xml = fs.readFileSync(sitemapPath, 'utf8');
      const updated = xml.replace(/<lastmod>[^<]*<\/lastmod>/, `<lastmod>${lastmod}</lastmod>`);
      fs.writeFileSync(sitemapPath, updated, 'utf8');
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), staticSiteOptimizePlugin(), staticSitePostPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
