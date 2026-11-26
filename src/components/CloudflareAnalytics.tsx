import { useEffect } from 'react';

const CLOUDFLARE_SCRIPT_ID = 'cloudflare-web-analytics';
const CLOUDFLARE_BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js';

export default function CloudflareAnalytics() {
  useEffect(() => {
    const token = import.meta.env.VITE_CLOUDFLARE_BEACON_TOKEN?.trim();
    if (!token || document.getElementById(CLOUDFLARE_SCRIPT_ID)) {
      return;
    }

    const script = document.createElement('script');
    script.id = CLOUDFLARE_SCRIPT_ID;
    script.defer = true;
    script.src = CLOUDFLARE_BEACON_SRC;
    script.setAttribute('data-cf-beacon', JSON.stringify({ token }));

    document.head.appendChild(script);
  }, []);

  return null;
}
