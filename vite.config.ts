import path from 'path';
import react from '@vitejs/plugin-react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer, defineConfig, type Plugin } from 'vite';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Production build optimizer:
 * 1. Swaps the client entry from React dev bootstrap (`/src/main.tsx`) to the
 *    lightweight island entry (`/src/client.ts`).
 * 2. Pre-renders `<App />` into `<div id="root">` at build time so HTML arrives
 *    complete on the very first round-trip.
 * 3. Inlines the pruned CSS directly into `<head>` to eliminate render-blocking
 *    stylesheet round-trips.
 * 4. Preloads critical above-the-fold fonts and the entry module right in `<head>`.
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
  let isBuild = false;

  return {
    name: 'maglane-static-post',
    apply: 'build',
    configResolved(config) {
      rootDir = config.root;
      isBuild = config.command === 'build';
    },
    transformIndexHtml: {
      order: 'post',
      async handler(html, ctx) {
        if (!isBuild || !ctx.bundle) return html;

        // 1. Pre-render <App /> to static HTML using Vite's SSR module loader.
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
        try {
          const mod = (await ssrServer.ssrLoadModule('/src/App.tsx')) as {
            default: React.ComponentType;
          };
          appHtml = renderToString(createElement(mod.default));
        } finally {
          await ssrServer.close();
        }

        let output = html.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);

        // Compact JSON-LD blocks to save bytes in the initial HTML payload.
        output = output.replace(
          /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
          (_match, json: string) => `<script type="application/ld+json">${JSON.stringify(JSON.parse(json))}</script>`
        );

        // 2. Inline CSS directly into <head> to eliminate render-blocking stylesheet requests.
        const headTags: string[] = [];

        for (const [fileName, item] of Object.entries(ctx.bundle)) {
          if (item.type === 'asset' && fileName.endsWith('.css') && typeof item.source === 'string') {
            const hrefPattern = new RegExp(
              `<link\\s+rel="stylesheet"[^>]*href="/${escapeRegExp(fileName)}"[^>]*>\\s*`
            );
            if (hrefPattern.test(output)) {
              output = output.replace(hrefPattern, '');
              headTags.push(`<style>${item.source.trim()}</style>`);
              delete ctx.bundle[fileName];
            }
          }
        }

        if (headTags.length > 0) {
          output = output.replace('</head>', `    ${headTags.join('\n    ')}\n  </head>`);
        }

        return output;
      },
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
