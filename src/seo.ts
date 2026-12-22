import { FAQS, LINKS } from './content';
import { SCREENS } from './sections/screensData';

export const SITE_URL = 'https://maglane.io/';
export const OG_IMAGE_URL = `${SITE_URL}maglane-og.jpg`;
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
/** Describes what maglane-og.jpg shows, so every page sharing it uses the same alt. */
export const OG_IMAGE_ALT = 'Maglane: collect, check and rotate proxies on your own servers';
export const BLOG_INDEX_TITLE = 'Maglane Blog - Self-Hosted Proxy Pool Guides';
export const BLOG_INDEX_DESCRIPTION =
  'Guides on automating proxy scraping and checking, moving from Scrapoxy or mubeng, and running self-hosted rotating proxy pools with Maglane.';

export interface BlogPostMeta {
  slug: string;
  title: string;
  description: string;
  date: string;
  updated: string;
  author: string;
  authorUrl: string;
  tags: string[];
  readingMinutes: number;
  wordCount: number;
}

function organizationNode() {
  return {
    '@type': 'Organization',
    '@id': `${SITE_URL}#organization`,
    name: 'Maglane',
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}icon-512.png`,
      width: 512,
      height: 512,
    },
    sameAs: ['https://github.com/maglane-io', LINKS.github, LINKS.discord],
  };
}

function websiteNode() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_URL}#website`,
    name: 'Maglane',
    alternateName: 'maglane.io',
    url: SITE_URL,
    inLanguage: 'en',
    publisher: { '@id': `${SITE_URL}#organization` },
  };
}

export function buildStructuredData() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(),
      websiteNode(),
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_URL}#software`,
        name: 'Maglane',
        alternateName: 'Magpie',
        description:
          'Open-source, self-hosted, multi-user proxy scraper, checker and rotator. It scrapes public proxy lists on a schedule, imports your own proxies, keeps checking which ones work, tracks health and reputation, and serves the healthy ones through rotating endpoints.',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Linux, macOS, Windows',
        softwareRequirements: 'Docker, Docker Compose',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        license: LINKS.license,
        url: SITE_URL,
        downloadUrl: LINKS.github,
        softwareHelp: {
          '@type': 'CreativeWork',
          url: `${SITE_URL}docs/`,
        },
        publisher: { '@id': `${SITE_URL}#organization` },
        screenshot: SCREENS.map((screen) => ({
          '@type': 'ImageObject',
          url: `${SITE_URL}screen-${screen.id}-1600.webp`,
          caption: screen.alt,
          width: 1600,
          height: 1000,
        })),
        featureList: [
          'Scheduled proxy scraping and imports for IPv4, IPv6, and provider hostnames',
          'Continuous HTTP, HTTPS, SOCKS4, and SOCKS5 health checks',
          'Rotating proxy endpoints over TCP, QUIC, and HTTP/3',
          'Proxy reputation scoring, latency tracking, and uptime monitoring',
          'Multi-user workspaces with owner, admin, operator, and viewer roles',
          'Pool degradation alerts via email, Slack, Discord, and signed webhooks',
          'REST and GraphQL APIs with encrypted proxy credential storage in PostgreSQL',
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}#faq`,
        url: `${SITE_URL}#faq`,
        isPartOf: { '@id': `${SITE_URL}#website` },
        mainEntity: FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
    ],
  };
}

export function buildBlogIndexStructuredData(posts: BlogPostMeta[]) {
  const blogUrl = `${SITE_URL}blog/`;
  const lastModified = posts.reduce((acc, post) => (post.updated > acc ? post.updated : acc), '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(),
      websiteNode(),
      {
        '@type': 'CollectionPage',
        '@id': `${blogUrl}#webpage`,
        url: blogUrl,
        name: BLOG_INDEX_TITLE,
        description: BLOG_INDEX_DESCRIPTION,
        inLanguage: 'en',
        ...(lastModified ? { dateModified: `${lastModified}T00:00:00Z` } : {}),
        isPartOf: { '@id': `${SITE_URL}#website` },
        mainEntity: { '@id': `${blogUrl}#blog` },
        breadcrumb: { '@id': `${blogUrl}#breadcrumb` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: OG_IMAGE_URL,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
        },
      },
      {
        '@type': 'Blog',
        '@id': `${blogUrl}#blog`,
        name: 'Maglane Blog',
        description: BLOG_INDEX_DESCRIPTION,
        url: blogUrl,
        inLanguage: 'en',
        isPartOf: { '@id': `${SITE_URL}#website` },
        publisher: { '@id': `${SITE_URL}#organization` },
        blogPost: posts.map((post) => {
          const postUrl = `${blogUrl}${post.slug}/`;
          return {
            '@type': 'BlogPosting',
            '@id': `${postUrl}#article`,
            headline: post.title,
            description: post.description,
            url: postUrl,
            mainEntityOfPage: { '@type': 'WebPage', '@id': postUrl },
            inLanguage: 'en',
            datePublished: `${post.date}T00:00:00Z`,
            dateModified: `${post.updated}T00:00:00Z`,
            author: {
              '@type': 'Person',
              name: post.author,
              url: post.authorUrl,
            },
            publisher: { '@id': `${SITE_URL}#organization` },
            image: {
              '@type': 'ImageObject',
              url: OG_IMAGE_URL,
              width: OG_IMAGE_WIDTH,
              height: OG_IMAGE_HEIGHT,
            },
            keywords: post.tags,
          };
        }),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${blogUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: SITE_URL,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Blog',
            item: blogUrl,
          },
        ],
      },
    ],
  };
}

export function buildBlogPostStructuredData(post: BlogPostMeta) {
  const blogUrl = `${SITE_URL}blog/`;
  const postUrl = `${blogUrl}${post.slug}/`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(),
      websiteNode(),
      {
        '@type': 'BlogPosting',
        '@id': `${postUrl}#article`,
        headline: post.title,
        description: post.description,
        url: postUrl,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': postUrl,
        },
        inLanguage: 'en',
        datePublished: `${post.date}T00:00:00Z`,
        dateModified: `${post.updated}T00:00:00Z`,
        author: {
          '@type': 'Person',
          name: post.author,
          url: post.authorUrl,
        },
        publisher: { '@id': `${SITE_URL}#organization` },
        image: {
          '@type': 'ImageObject',
          url: OG_IMAGE_URL,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
        },
        keywords: post.tags,
        wordCount: post.wordCount,
        isPartOf: { '@id': `${blogUrl}#blog` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${postUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: SITE_URL,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Blog',
            item: blogUrl,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: post.title,
            item: postUrl,
          },
        ],
      },
    ],
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function serializeStructuredData(): string {
  return serializeJsonLd(buildStructuredData());
}
