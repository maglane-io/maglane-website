import { FAQS, LINKS } from './content';
import { SCREENS } from './sections/screensData';

const SITE_URL = 'https://maglane.io/';

export function buildStructuredData() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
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
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}#website`,
        name: 'Maglane',
        alternateName: 'maglane.io',
        url: SITE_URL,
        inLanguage: 'en',
        publisher: { '@id': `${SITE_URL}#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_URL}#software`,
        name: 'Maglane',
        description:
          'Open-source, self-hosted, multi-user proxy manager that collects proxies, checks which ones work, tracks health and reputation, and serves them through rotating endpoints.',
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
          'REST and GraphQL APIs with encrypted proxy credential storage',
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

export function serializeStructuredData(): string {
  return JSON.stringify(buildStructuredData()).replace(/</g, '\\u003c');
}
