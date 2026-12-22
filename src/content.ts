export const LINKS = {
  github: 'https://github.com/maglane-io/maglane',
  blog: '/blog/',
  rss: '/blog/rss.xml',
  docs: '/docs/',
  firstProxy: '/docs/learn/first-proxy/',
  installation: '/docs/getting-started/installation/',
  deployment: '/docs/operations/deployment/',
  discord: 'https://discord.gg/7FWAGXzhkC',
  discussions: 'https://github.com/maglane-io/maglane/discussions/new?category=setup-help',
  license: 'https://github.com/maglane-io/maglane/blob/master/LICENSE',
  issues: 'https://github.com/maglane-io/maglane/issues',
  author: 'https://github.com/Kuucheen',
} as const;

export type OperatingSystem = 'macos' | 'linux' | 'windows';

const UNIX_INSTALL = 'curl -fsSL https://maglane.io/install.sh | bash';
const WINDOWS_INSTALL = 'irm https://maglane.io/install.ps1 | iex';

export const INSTALL: Record<OperatingSystem, { label: string; command: string; prompt: string }> = {
  macos: { label: 'macOS', command: UNIX_INSTALL, prompt: '$' },
  linux: { label: 'Linux', command: UNIX_INSTALL, prompt: '$' },
  windows: { label: 'Windows', command: WINDOWS_INSTALL, prompt: 'PS>' },
};

export const OPERATING_SYSTEMS: OperatingSystem[] = ['macos', 'linux', 'windows'];

export function detectOperatingSystem(): OperatingSystem {
  if (typeof navigator === 'undefined') return 'linux';
  const agent = navigator.userAgent.toLowerCase();
  if (agent.includes('windows')) return 'windows';
  if (agent.includes('mac os') || agent.includes('macintosh')) return 'macos';
  return 'linux';
}

/* Also used to build the FAQPage JSON-LD via src/seo.ts at build time. */
export const FAQS: { question: string; answer: string }[] = [
  {
    question: 'What is Maglane?',
    answer:
      'Maglane is a self-hosted, multi-user proxy scraper, checker and rotator. It scrapes public proxy lists on a schedule and imports your own proxies, keeps checking which ones work, tracks their health and reputation, and serves the healthy ones through rotating proxy endpoints.',
  },
  {
    question: 'Can Maglane automate scraping and checking public proxies?',
    answer:
      'Yes. Add the public proxy lists you use as sources. Maglane scrapes them on a schedule, checks the proxies it finds, and keeps rechecking them. You can export the working ones or use them through a rotating endpoint, so you do not need a separate proxy scraper and proxy checker.',
  },
  {
    question: 'How do I install Maglane?',
    answer:
      'Run the one-command installer for macOS, Linux, or Windows PowerShell. It creates a maglane/ directory, generates credentials, and starts the stack with Docker Compose. You can also clone the repository and run Docker Compose yourself.',
  },
  {
    question: 'Does installing Maglane give me a working proxy pool?',
    answer:
      'No. Maglane manages the proxies you import or discover from sources you configure. It does not ship a proxy pool.',
  },
  {
    question: 'Which protocols are supported?',
    answer:
      'HTTP, HTTPS, SOCKS4, and SOCKS5 proxies. Rotating endpoints accept TCP, QUIC, and HTTP/3 transports where applicable and connect to upstream proxies over TCP. IPv4, IPv6, and provider hostnames can be imported, checked, and rotated.',
  },
  {
    question: 'Can my team share one Maglane instance?',
    answer:
      'Yes. Accounts join workspaces with owner, admin, operator, or viewer roles. Workspaces own the proxies, rotating endpoints, and alert rules.',
  },
  {
    question: 'Why does PROXY_ENCRYPTION_KEY matter?',
    answer:
      'It encrypts proxy credentials and alert destination secrets stored in PostgreSQL. Keep it unchanged and backed up. If it changes or is lost, previously stored credentials cannot be decrypted.',
  },
  {
    question: 'Is Maglane open source?',
    answer: 'Yes. Maglane is licensed under the GNU Affero General Public License v3.0.',
  },
];
