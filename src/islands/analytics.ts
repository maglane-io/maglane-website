const CLOUDFLARE_SCRIPT_ID = 'cloudflare-web-analytics';
const CLOUDFLARE_BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js';

export function mountCloudflareAnalytics(): () => void {
  const token = import.meta.env.VITE_CLOUDFLARE_BEACON_TOKEN?.trim();
  if (!token || document.getElementById(CLOUDFLARE_SCRIPT_ID)) {
    return () => {};
  }

  let cancelled = false;
  const inject = () => {
    if (cancelled || document.getElementById(CLOUDFLARE_SCRIPT_ID)) return;
    const script = document.createElement('script');
    script.id = CLOUDFLARE_SCRIPT_ID;
    script.defer = true;
    script.src = CLOUDFLARE_BEACON_SRC;
    script.setAttribute('data-cf-beacon', JSON.stringify({ token }));
    document.head.appendChild(script);
  };

  if (document.readyState === 'complete') {
    const timer = window.setTimeout(inject, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }

  const onLoad = () => {
    window.setTimeout(inject, 0);
  };
  window.addEventListener('load', onLoad, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('load', onLoad);
  };
}
