---
title: "Migrating from Scrapoxy to Maglane"
description: "Scrapoxy was discontinued in February 2026. Map Scrapoxy concepts to Maglane, see what Maglane does not replace, and move one job with a rollback plan."
slug: "migrating-from-scrapoxy-to-maglane"
date: "2026-12-06"
updated: "2026-12-06"
author: "Kuucheen"
authorUrl: "https://github.com/Kuucheen"
tags: ["migration", "scrapoxy", "self-hosted", "proxy-rotation"]
order: 1
---

> Tested with Scrapoxy 4.x and Maglane v2.2.0, December 2026.

Scrapoxy announced its end of life on February 6, 2026 ([scrapoxy.io](https://scrapoxy.io/), [scrapoxy/scrapoxy](https://github.com/scrapoxy/scrapoxy), verified December 2026). Public Docker images were removed, the public documentation went offline, and the shared backend that non-paying installations relied on for GeoIP lookup and proxy validation was shut down. Because Scrapoxy's source licence restricted forks, there is no official community continuation of the original codebase.

If you ran Scrapoxy in front of your own proxy providers or proxy lists, you need a self-hosted replacement that does not depend on any third-party control plane. This guide walks through migrating to **Maglane** (`v2.2.0`, AGPL-3.0), starting with what maps cleanly, what does not, and how to cut over one scheduled job at a time.

## Check whether Maglane actually fits your Scrapoxy setup

Before installing anything, check which Scrapoxy features you relied on. Scrapoxy combined two distinct jobs: routing traffic across upstream proxies *and* dynamically provisioning short-lived proxy VMs on AWS, GCP, Azure, or DigitalOcean.

**Maglane is a good fit if you used Scrapoxy to:**

- Aggregate upstream proxy endpoints from one or more providers (hostnames, IPv4, IPv6, with or without credentials) or static proxy lists.
- Continuously verify which upstream routes are alive and remove failing routes from rotation.
- Give multiple crawlers or teammates one stable rotating HTTP or SOCKS listener instead of hardcoding provider lists in every scraper.
- Monitor pool health and receive alerts (email, Slack, Discord, or signed webhooks) when usable routes drop.

**Maglane does *not* replace these Scrapoxy features:**

- **Dynamic cloud VM provisioning and auto-scaling.** Maglane does not launch, scale, or destroy AWS, GCP, Azure, or DigitalOcean instances. You must supply your own upstream proxies (provider gateways, static proxy servers, or your own VMs).
- **TLS interception (MITM) and User-Agent spoofing.** Maglane forwards `CONNECT` and SOCKS tunnels without decrypting TLS traffic or rewriting HTTP headers.
- **Sticky sessions by cookie or request header.** Maglane's rotating listeners pick the next healthy upstream in ID order for each fresh request or connection. An established `CONNECT` or SOCKS tunnel keeps its upstream until the tunnel closes, but Maglane does not pin a browser context or cookie jar to one exit IP across new connections.
- **Vendor-specific API connectors.** You import provider gateway hostnames or proxy lists directly (via the dashboard or `POST /api/addProxies`), rather than configuring Scrapoxy-style provider plugins.

If you depend on cloud instance auto-scaling, TLS interception, or sticky session IDs in proxy usernames, look at [Octoprox](https://github.com/octoprox/octoprox) (`v7.0.3`, Apache-2.0, verified December 2026) instead.

## Concept map: Scrapoxy to Maglane

| Scrapoxy v4 concept | Maglane v2.2.0 equivalent | Operational difference |
| --- | --- | --- |
| Project | Workspace + Rotating listener | Workspaces own proxies, tags, checker settings, alerts, and listeners. You can run multiple listeners in one workspace. |
| Project token (`base64(user:pass)`) | Listener authentication (`auth_username` / `auth_password`) | Configured directly when creating a rotating listener. Separate from dashboard login and API bearer tokens. |
| Connector (provider endpoints) | Imported routes + Workspace tags | Import provider hostnames (`gw.provider.example:8080`) or IP lists and tag them by provider or tier. |
| Free proxies list | Manual import or scheduled scrape source | Imports support hostnames, IPv4, IPv6, and credentials; optional scheduled scraping supports IPv4 lists. |
| Proxy port `8888`, GUI/API `8890` | Rotating ports `20000–20100`, UI `5050`, API `5656` | Each rotating listener gets its own port from `ROTATING_PROXY_PORT_START`..`ROTATING_PROXY_PORT_END`. |
| Shared GeoIP & online check backend | Self-contained Go checker + workspace judges + optional local GeoLite | Zero external control-plane dependency; checks run from your own backend container against judges you control. |
| `x-scrapoxy-proxyname` header | Proxy detail & check history in UI/API | Maglane does not inject custom headers into target responses; inspect route health and history in `/proxies` or via REST/GraphQL. |
| Cloud connectors, MITM, cookie sessions | {{no}} Not built in | Provide your own upstreams, or choose an alternative that implements those features. |

## Step 1: Collect your upstream proxy endpoints

If your Scrapoxy container is still running locally with file storage (`STORAGE_FILE_FILENAME`, commonly `/cfg/scrapoxy.json`), copy that file so you have a complete inventory of your projects, proxy auth tokens, and static proxy lists:

```bash
docker cp scrapoxy:/cfg/scrapoxy.json ./scrapoxy.json
```

If you used MongoDB storage, export the `projects`, `credentials`, `connectors`, and `freeproxies` collections with `mongoexport`.

From that inventory (or directly from your proxy vendors' dashboards), build a clean plain-text list of the upstream routes you want Maglane to check and rotate. Maglane's importer accepts one route per line **without** a `http://` or `socks5://` scheme prefix:

```text
gw1.provider-a.example:8080
user:pass@gw2.provider-a.example:8080
198.51.100.14:3128:user:pass
[2001:db8::42]:1080
```

Keep each provider's endpoints in a separate file (for example, `provider-a.txt` and `provider-b.txt`) so you can tag them cleanly on import.

## Step 2: Start Maglane and verify checker settings

Install Maglane with Docker Compose using the [installation guide](https://maglane.io/docs/getting-started/installation/). Before starting the stack in production, set a strong, stable `PROXY_ENCRYPTION_KEY` in `.env` and back it up. PostgreSQL stores upstream proxy credentials and alert destination secrets encrypted with that key.

Once the stack is up at `http://localhost:5050`:

1. Create your initial admin user and open **Checker Settings** (`/checker/settings`).
2. Under **Default**, enable the upstream protocol your proxies speak (`http`, `https`, `socks4`, or `socks5`) with **TCP** transport. Rotating listeners always connect to upstream proxies over TCP, so a route needs successful current TCP check evidence to become eligible for rotation.
3. Open **Judges** (`/checker/judges`) and verify that at least one judge URL is reachable from your host and its validation regex matches the response.

## Step 3: Import your pool and confirm healthy routes

Import your route files in **Proxies → Add Proxies** (`/proxies`), or over the REST API (`POST /api/addProxies`, documented in the [proxies API reference](https://maglane.io/docs/api/rest-proxies/)):

```bash
curl --silent --show-error --fail-with-body \
  -H "Authorization: Bearer $MAGLANE_TOKEN" \
  -H "X-Workspace-ID: $MAGLANE_WORKSPACE_ID" \
  -F 'file=@provider-a.txt' \
  "$MAGLANE_ORIGIN/api/addProxies?tagId=$PROVIDER_A_TAG_ID"
```

Read the JSON import summary (`details.parsedCount`, `details.invalidFormatCount`, `details.blacklistedCount`). Acceptance means the routes are stored and queued; it does not mean they are healthy yet.

Wait for the checker to run through the imported routes, or use **Check now** on one or two test routes from the proxy list's Actions menu to confirm your judge and credentials work before importing a larger list. The [first proxy workflow](https://maglane.io/docs/learn/first-proxy/) explains how to read `health_known` and check history if a route stays unknown or fails.

## Step 4: Create a rotating listener

Open **Rotating Proxies** (`/rotating`) or call `POST /api/rotatingProxies` ([rotating proxies API](https://maglane.io/docs/api/rest-rotating-proxies/)):

- **Listener protocol & transport:** Choose `http` over `tcp` to match Scrapoxy's HTTP proxy listener (Maglane also supports `https`, `socks4`, `socks5`, and `quic`/`http3` client listeners).
- **Upstream protocol:** Match the protocol you enabled in Checker Settings.
- **Filters:** Start without tight reputation or uptime cutoffs until you confirm traffic flows, then narrow to `good` / `neutral` reputation or a minimum uptime percentage once check history accumulates.
- **Authentication:** Enable listener authentication and set dedicated client credentials. You can reuse the decoded username and password from your Scrapoxy project token if you want to minimize changes in client secrets.

Note the allocated port (for example `20000`) and verify end-to-end forwarding with `curl` before touching any crawler:

```bash
curl --fail --show-error --max-time 30 \
  --proxy http://127.0.0.1:20000 \
  --proxy-user crawler-client \
  -w '\n' \
  https://api.ipify.org
```

Run the command twice against an IP-echo endpoint (or your own judge URL) to see distinct exit IPs when your pool has multiple healthy routes. Remember Maglane's exact boundary ([rotation internals](https://maglane.io/docs/backend/rotation/)): each fresh HTTP request or new `CONNECT` tunnel advances the rotator's cursor to the next qualifying route, while an open `CONNECT` or SOCKS tunnel stays on its upstream until it closes.

## Step 5: Cut over one scheduled job first

Do not repoint every spider at once. Pick one non-critical scheduled job that has clear success/failure metrics:

1. Point that job's proxy setting from `http://<user>:<pass>@<scrapoxy-host>:8888` to `http://<user>:<pass>@<maglane-host>:20000`.
2. If you run Scrapy, follow the [Scrapy integration guide](https://maglane.io/docs/integrations/scrapy/) rather than copying old Scrapoxy middleware code, and remove any Scrapoxy-specific middlewares that call Scrapoxy's commander API (`:8890`) or inspect `x-scrapoxy-proxyname` headers.
3. Add a Maglane **Alert rule** (`/alerts`) on that rotating listener with condition **Usable routes** and a minimum threshold matching your safety floor (at least `1` for an empty-pool alert). Incidents open after two sustained minutes below threshold and close with one recovery message after two healthy minutes ([alerts guide](https://maglane.io/docs/user-guide/alerts/)).
4. Watch one full scheduled run: compare HTTP status codes, timeout rate, and target-side blocks against the previous week's baseline.

## Rollback plan

Keep the cutover reversible until two or three consecutive runs look clean:

- Store the proxy URL in an environment variable or deployment secret (`MAGLANE_PROXY_URL` / `HTTP_PROXY`) instead of baking ports into spider code.
- If your old Scrapoxy container still forwards static proxies locally (without needing Scrapoxy's shut-down backend), leave it stopped rather than deleted for a week, or keep a direct upstream provider endpoint as your emergency fallback URL.
- Rolling back one job is then a single environment variable change and job restart, without touching the rest of your pipeline.

Once that first job runs cleanly through Maglane, move the remaining crawlers onto the same rotating listener, or create separate listeners and workspaces for teams or protocols that need isolated pools.
