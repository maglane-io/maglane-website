export const SCREENS = [
  {
    id: 'dashboard',
    label: 'dashboard',
    alt: 'Maglane dashboard with alive, total, and scraped proxy counts, a proxy inventory chart against the proxy limit, and recent checks',
  },
  {
    id: 'proxy-list',
    label: 'proxies',
    alt: 'Maglane proxy list with status, tags, latency, type, country, reputation, and last check columns',
  },
  {
    id: 'proxy-details',
    label: 'details',
    alt: 'Maglane proxy details with hourly response times, an hourly availability grid, network and connection details, and a reputation score',
  },
  {
    id: 'workspace',
    label: 'workspace',
    alt: 'Maglane workspace overview with monthly check and scrape allowance usage, a projected usage chart, plan details, and route capacity',
  },
  {
    id: 'alerts',
    label: 'alerts',
    alt: 'Maglane alert destinations for Discord, Slack, webhook, and email',
  },
] as const;
