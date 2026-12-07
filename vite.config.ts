import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import react from '@vitejs/plugin-react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer, defineConfig, loadEnv, type Plugin } from 'vite';

// outfit-brand.woff2 is < 4 KB and gets base64-inlined directly into CSS by Vite.
const PRELOAD_FONT_BASES = ['geist-latin-subset', 'geist-mono-latin-subset'];

interface RawBlogFile {
  fileName: string;
  raw: string;
}

interface BlogArtifacts {
  pages: { relativePath: string; html: string }[];
  rssXml: string;
  sitemapXml: string;
}

interface BlogRenderModule {
  renderBlogArtifacts: (
    rawFiles: RawBlogFile[],
    options: {
      preloadTags: string[];
      styleTags: string[];
      rootLastMod: string;
      cfBeaconToken?: string;
    }
  ) => BlogArtifacts;
}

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

function readBlogFiles(rootDir: string): RawBlogFile[] {
  const blogDir = path.resolve(rootDir, 'content', 'blog');
  if (!fs.existsSync(blogDir)) return [];
  return fs
    .readdirSync(blogDir)
    .filter((fileName) => fileName.endsWith('.md'))
    .sort()
    .map((fileName) => ({
      fileName,
      raw: fs.readFileSync(path.join(blogDir, fileName), 'utf8'),
    }));
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveCloudflareBeaconToken(mode: string, envDir: string): string | undefined {
  const env = loadEnv(mode, envDir, 'VITE_');
  return env.VITE_CLOUDFLARE_BEACON_TOKEN || process.env.VITE_CLOUDFLARE_BEACON_TOKEN;
}

/**
 * Serves pre-rendered blog pages, RSS, and sitemap during `vite dev`.
 */
function blogDevPlugin(): Plugin {
  let rootDir = process.cwd();
  let cfBeaconToken: string | undefined;
  return {
    name: 'maglane-blog-dev',
    apply: 'serve',
    configResolved(config) {
      rootDir = config.root;
      cfBeaconToken = resolveCloudflareBeaconToken(config.mode, config.envDir || rootDir);
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url?.split('?')[0] ?? '';
        if (
          rawUrl !== '/blog' &&
          !rawUrl.startsWith('/blog/') &&
          rawUrl !== '/sitemap.xml'
        ) {
          next();
          return;
        }
        try {
          const mod = (await server.ssrLoadModule('/src/blog/render.tsx')) as BlogRenderModule;
          const artifacts = mod.renderBlogArtifacts(readBlogFiles(rootDir), {
            preloadTags: [],
            styleTags: ['<link rel="stylesheet" href="/src/styles.css" />'],
            rootLastMod: getContentLastModifiedDate(rootDir),
            cfBeaconToken,
          });

          if (rawUrl === '/sitemap.xml') {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/xml; charset=utf-8');
            res.end(artifacts.sitemapXml);
            return;
          }
          if (rawUrl === '/blog/rss.xml') {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
            res.end(artifacts.rssXml);
            return;
          }

          const normalized = rawUrl.endsWith('/') ? rawUrl : `${rawUrl}/`;
          const targetRel = `${normalized.slice(1)}index.html`;
          const page = artifacts.pages.find((item) => item.relativePath === targetRel);
          if (!page) {
            next();
            return;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(page.html);
        } catch (err) {
          next(err as Error);
        }
      });
    },
  };
}

/**
 * Production build optimizer:
 * 1. Swaps the client entry from React dev bootstrap (`/src/main.tsx`) to the
 *    lightweight island entry (`/src/client.ts`).
 * 2. Pre-renders `<App />` into `<div id="root">` and injects unified `@graph`
 *    JSON-LD generated from `src/seo.ts` so structured data stays in sync.
 * 3. Preloads critical above-the-fold fonts and inlines the CSS directly into
 *    `<head>` to eliminate render-blocking stylesheet round-trips.
 * 4. Pre-renders static blog pages (`dist/blog/index.html`, `dist/blog/<slug>/index.html`),
 *    RSS (`dist/blog/rss.xml`), and generated `dist/sitemap.xml` with zero extra client JS.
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
  let cfBeaconToken: string | undefined;
  let pendingBlogArtifacts: BlogArtifacts | null = null;

  return {
    name: 'maglane-static-post',
    apply: 'build',
    configResolved(config) {
      rootDir = config.root;
      outDir = config.build.outDir;
      isBuild = config.command === 'build';
      cfBeaconToken = resolveCloudflareBeaconToken(config.mode, config.envDir || rootDir);
    },
    transformIndexHtml: {
      order: 'post',
      async handler(html, ctx) {
        if (!isBuild || !ctx.bundle) return html;

        // 1. Collect critical font preloads and inline CSS into <head>.
        const preloadTags: string[] = [];
        const styleTags: string[] = [];
        let output = html;

        for (const [fileName, item] of Object.entries(ctx.bundle)) {
          if (item.type !== 'asset') continue;

          if (
            fileName.endsWith('.woff2') &&
            PRELOAD_FONT_BASES.some(
              (base) => path.basename(fileName).startsWith(`${base}-`) || path.basename(fileName) === `${base}.woff2`
            )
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

        // 2. Pre-render <App />, JSON-LD, and static blog pages via Vite's SSR loader.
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
          const blogMod = (await ssrServer.ssrLoadModule('/src/blog/render.tsx')) as BlogRenderModule;

          appHtml = renderToString(createElement(appMod.default));
          structuredDataJson = seoMod.serializeStructuredData();
          pendingBlogArtifacts = blogMod.renderBlogArtifacts(readBlogFiles(rootDir), {
            preloadTags,
            styleTags,
            rootLastMod: getContentLastModifiedDate(rootDir),
            cfBeaconToken,
          });
        } finally {
          await ssrServer.close();
        }

        output = output.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
        output = output.replace(
          '<!-- MAGLANE_JSONLD -->',
          `<script type="application/ld+json">${structuredDataJson}</script>`
        );

        const headTags = [...preloadTags, ...styleTags];
        if (headTags.length > 0) {
          output = output.replace(/\n\s*<\/head>/, `\n    ${headTags.join('\n    ')}\n  </head>`);
        }

        return output;
      },
    },
    closeBundle() {
      if (!isBuild || !pendingBlogArtifacts) return;
      const distRoot = path.resolve(rootDir, outDir);

      for (const page of pendingBlogArtifacts.pages) {
        const targetPath = path.join(distRoot, page.relativePath);
        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
        fs.writeFileSync(targetPath, page.html, 'utf8');
      }

      const rssPath = path.join(distRoot, 'blog', 'rss.xml');
      fs.mkdirSync(path.dirname(rssPath), { recursive: true });
      fs.writeFileSync(rssPath, pendingBlogArtifacts.rssXml, 'utf8');

      const sitemapPath = path.join(distRoot, 'sitemap.xml');
      fs.writeFileSync(sitemapPath, pendingBlogArtifacts.sitemapXml, 'utf8');
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), blogDevPlugin(), staticSiteOptimizePlugin(), staticSitePostPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
