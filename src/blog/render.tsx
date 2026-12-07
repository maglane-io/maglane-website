import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_URL,
  OG_IMAGE_WIDTH,
  SITE_URL,
  buildBlogIndexStructuredData,
  buildBlogPostStructuredData,
  serializeJsonLd,
} from '../seo';
import { BlogIndexPage, BlogPostPage } from './components';
import { parseBlogPost, replaceStatusTokensPlain, type ParsedBlogPost, type RawBlogFile } from './markdown';

export interface BlogRenderOptions {
  preloadTags: string[];
  styleTags: string[];
  rootLastMod: string;
  cfBeaconToken?: string;
}

export interface BlogArtifacts {
  pages: { relativePath: string; html: string }[];
  rssXml: string;
  sitemapXml: string;
  posts: ParsedBlogPost[];
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc2822(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toUTCString();
}

function cfAnalyticsScript(token?: string): string {
  const clean = token?.trim();
  if (!clean) return '';
  const attr = escapeAttr(JSON.stringify({ token: clean }));
  return `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="${attr}"></script>`;
}

function buildHtmlDocument(params: {
  title: string;
  description: string;
  canonical: string;
  ogType: 'website' | 'article';
  ogImageAlt: string;
  articleMeta?: { published: string; modified: string; author: string; tags: string[] };
  jsonLd: unknown;
  bodyHtml: string;
  preloadTags: string[];
  styleTags: string[];
  cfBeaconToken?: string;
}): string {
  const articleTags = params.articleMeta
    ? [
        `<meta property="article:published_time" content="${escapeAttr(params.articleMeta.published)}" />`,
        `<meta property="article:modified_time" content="${escapeAttr(params.articleMeta.modified)}" />`,
        `<meta property="article:author" content="${escapeAttr(params.articleMeta.author)}" />`,
        ...params.articleMeta.tags.map(
          (tag) => `<meta property="article:tag" content="${escapeAttr(tag)}" />`
        ),
      ].join('\n    ')
    : '';

  const analytics = cfAnalyticsScript(params.cfBeaconToken);
  const extraHead = [...params.preloadTags, ...params.styleTags, ...(analytics ? [analytics] : [])].join('\n    ');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeAttr(params.title)}</title>
    <meta name="description" content="${escapeAttr(params.description)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta name="theme-color" content="#205241" />

    <meta property="og:site_name" content="Maglane" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:title" content="${escapeAttr(params.title)}" />
    <meta property="og:description" content="${escapeAttr(params.description)}" />
    <meta property="og:url" content="${escapeAttr(params.canonical)}" />
    <meta property="og:type" content="${params.ogType}" />
    <meta property="og:image" content="${OG_IMAGE_URL}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />
    <meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />
    <meta property="og:image:alt" content="${escapeAttr(params.ogImageAlt)}" />
    ${articleTags}

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeAttr(params.title)}" />
    <meta name="twitter:description" content="${escapeAttr(params.description)}" />
    <meta name="twitter:image" content="${OG_IMAGE_URL}" />
    <meta name="twitter:image:alt" content="${escapeAttr(params.ogImageAlt)}" />

    <link rel="canonical" href="${escapeAttr(params.canonical)}" />
    <link rel="alternate" type="application/rss+xml" title="Maglane Blog" href="${SITE_URL}blog/rss.xml" />

    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <script type="application/ld+json">${serializeJsonLd(params.jsonLd)}</script>
    ${extraHead}
  </head>
  <body>
    ${params.bodyHtml}
  </body>
</html>
`;
}

function buildRssXml(posts: ParsedBlogPost[]): string {
  const latestDate = posts.reduce((acc, post) => (post.updated > acc ? post.updated : acc), '2026-12-06');
  const items = posts
    .map((post) => {
      const url = `${SITE_URL}blog/${post.slug}/`;
      const categories = post.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`).join('\n');
      return `    <item>
      <title>${escapeXml(replaceStatusTokensPlain(post.title))}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      <pubDate>${toRfc2822(post.date)}</pubDate>
      <description>${escapeXml(replaceStatusTokensPlain(post.description))}</description>
${categories}
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Maglane Blog</title>
    <link>${SITE_URL}blog/</link>
    <description>Migration guides and operational notes for running self-hosted rotating proxy pools with Maglane.</description>
    <language>en-us</language>
    <lastBuildDate>${toRfc2822(latestDate)}</lastBuildDate>
    <atom:link href="${SITE_URL}blog/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

function buildSitemapXml(rootLastMod: string, posts: ParsedBlogPost[]): string {
  const blogLastMod = posts.reduce((acc, post) => (post.updated > acc ? post.updated : acc), rootLastMod);
  const urls: { loc: string; lastmod: string }[] = [
    { loc: SITE_URL, lastmod: rootLastMod },
    { loc: `${SITE_URL}blog/`, lastmod: blogLastMod },
    ...posts.map((post) => ({
      loc: `${SITE_URL}blog/${post.slug}/`,
      lastmod: post.updated,
    })),
  ];

  const entries = urls
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

export function renderBlogArtifacts(rawFiles: RawBlogFile[], options: BlogRenderOptions): BlogArtifacts {
  const posts = rawFiles.map(parseBlogPost).sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.order !== b.order) return a.order - b.order;
    return a.slug.localeCompare(b.slug);
  });

  const seenSlugs = new Set<string>();
  for (const post of posts) {
    if (seenSlugs.has(post.slug)) {
      throw new Error(`Duplicate blog slug "${post.slug}".`);
    }
    seenSlugs.add(post.slug);
  }

  const pages: { relativePath: string; html: string }[] = [];

  const indexTitle = 'Blog - Maglane';
  const indexDescription =
    'Migration guides and operational notes for running self-hosted rotating proxy pools with Maglane.';
  const indexBody = renderToStaticMarkup(createElement(BlogIndexPage, { posts }));
  pages.push({
    relativePath: 'blog/index.html',
    html: buildHtmlDocument({
      title: indexTitle,
      description: indexDescription,
      canonical: `${SITE_URL}blog/`,
      ogType: 'website',
      ogImageAlt: 'Maglane Blog: guides for self-hosted rotating proxy pools',
      jsonLd: buildBlogIndexStructuredData(posts),
      bodyHtml: indexBody,
      preloadTags: options.preloadTags,
      styleTags: options.styleTags,
      cfBeaconToken: options.cfBeaconToken,
    }),
  });

  for (const post of posts) {
    const otherPosts = posts.filter((candidate) => candidate.slug !== post.slug);
    const postBody = renderToStaticMarkup(createElement(BlogPostPage, { post, otherPosts }));
    pages.push({
      relativePath: `blog/${post.slug}/index.html`,
      html: buildHtmlDocument({
        title: `${post.title} - Maglane Blog`,
        description: post.description,
        canonical: `${SITE_URL}blog/${post.slug}/`,
        ogType: 'article',
        ogImageAlt: post.title,
        articleMeta: {
          published: `${post.date}T00:00:00Z`,
          modified: `${post.updated}T00:00:00Z`,
          author: post.authorUrl,
          tags: post.tags,
        },
        jsonLd: buildBlogPostStructuredData(post),
        bodyHtml: postBody,
        preloadTags: options.preloadTags,
        styleTags: options.styleTags,
        cfBeaconToken: options.cfBeaconToken,
      }),
    });
  }

  return {
    pages,
    rssXml: buildRssXml(posts),
    sitemapXml: buildSitemapXml(options.rootLastMod, posts),
    posts,
  };
}
