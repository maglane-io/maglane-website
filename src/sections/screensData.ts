export const SCREENS = [
  {
    id: 'dashboard',
    label: 'dashboard',
    alt: 'Maglane dashboard with a chart of alive proxies, open problems, traffic through rotating proxies, and rotating proxies ready to connect',
  },
  {
    id: 'proxy-list',
    label: 'proxies',
    alt: 'Maglane proxy list with status, tags, latency, type, country, reputation, and last check columns',
  },
  {
    id: 'proxy-details',
    label: 'details',
    alt: 'Maglane proxy details with health per protocol, hourly response times, an hourly availability grid, network and connection details, and a reputation score',
  },
  {
    id: 'workspace',
    label: 'workspace',
    alt: 'Maglane workspace usage with monthly check and scrape allowances, active proxies, a usage forecast, and plan details',
  },
  {
    id: 'alerts',
    label: 'alerts',
    alt: 'Maglane alerts with two open incidents and rules for success rate, latency, and alive proxies',
  },
] as const;
