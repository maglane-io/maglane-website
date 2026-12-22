---
title: "How to automate scraping and checking public proxies"
description: "Replace the scrape, check, repeat routine with one self-hosted tool that scrapes public proxy lists on a schedule and keeps checking which proxies work."
slug: "automate-scraping-and-checking-public-proxies"
date: "2026-12-21"
updated: "2026-12-21"
author: "Kuucheen"
authorUrl: "https://github.com/Kuucheen"
tags: ["proxy-scraper", "proxy-checker", "public-proxies", "tutorial"]
order: 1
---

> Tested with Maglane v2.2.0, December 2026.

If you use public proxies, you probably know the routine. You run a proxy scraper, paste the result into a proxy checker, and save the ones that work. A few hours later many of them are dead and you start over.

Maglane is a self-hosted proxy scraper, checker and rotator that does this for you. You give it the lists you already use. It scrapes them on a schedule, checks what it finds, and keeps rechecking, so you always have a current set of working proxies to export or connect through.

If you only need a list once, a small script is quicker. Maglane runs PostgreSQL and Redis under Docker Compose, which is worth it when you need working proxies every day.

## 1. Install Maglane

You need Docker. On macOS or Linux, run:

```bash
curl -fsSL https://maglane.io/install.sh | bash
```

Then open `http://localhost:5050` and register. The first account becomes the administrator. The [installation guide](https://maglane.io/docs/getting-started/installation/) covers Windows and manual setup.

## 2. Choose what to check

Open **Checker → Settings** before you add any lists. A new workspace only checks HTTPS, so turn on the protocols your lists contain. Maglane tests every proxy with every protocol you enable, so leave off the ones you don't use.

Two more settings on that page help with public proxies:

- **Retries:** set this to `0` or `1`. A dead proxy uses up every retry, and each retry counts as another check.
- **Act on failing proxies:** turn this on and choose **Delete** after three failed checks. Dead proxies then leave your pool without any work from you. If a list still contains one, the next scrape adds it back and Maglane checks it again.

## 3. Add your proxy lists

Open **Scrape sources**, click **Add sources**, and paste the URLs of your lists, one per line:

```text
https://lists.example/http.txt
https://lists.example/free-proxies.html
```

Maglane finds `ip:port` entries in plain text and reads HTML tables that keep the IP and port in separate columns. Leave **Requires JavaScript** off unless the page builds its list in the browser.

Scraping only picks up IPv4 proxies. Add IPv6 addresses, hostnames, and proxies with a login under **Proxies → Add Proxies** instead.

New sources are scraped right away. After that, Maglane spreads a [monthly allowance](https://maglane.io/docs/user-guide/workspaces/#check-and-scrape-allowances) over your lists and proxies. With the defaults, that works out to roughly:

| You have | Default allowance | How often |
| --- | --- | --- |
| 10 lists | 3,000 scrapes a month | each list every 2.5 hours |
| 5,000 proxies, one protocol, no retries | 1.5 million checks a month | each proxy every 2.5 hours |

It's your server, so you can raise or remove both limits under **Admin → Global checker** and **Admin → Global scraper**.

## 4. Use the working proxies

### Export a list

Open **Proxies → Export**, enable filters, and select **Only Alive Proxies**. The output format is a template, so `ip:port` gives you one plain address per line.

You can fetch the same list from a script. This returns the proxies that currently work over HTTP:

```bash
curl --fail --silent --show-error \
  -H "Authorization: Bearer $MAGLANE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"filter": true, "http": true,
       "proxyStatus": "alive", "outputFormat": "ip:port"}' \
  http://localhost:5050/api/user/export
```

The [authentication page](https://maglane.io/docs/api/authentication/) shows how to get a token.

### Or connect through one address

With a rotating proxy you don't need to export anything. Create one under **Rotating proxies**, pick the upstream protocol, and turn on authentication. Then point your tool at the port Maglane assigns:

```bash
curl --proxy http://localhost:20000 --proxy-user crawler https://example.com/
```

Each new request or connection goes through the next healthy proxy. The pool behind that address keeps changing, but your scripts don't have to.

## Be careful with public proxies

You don't know who runs them. They can read and change unencrypted traffic, and a passed check only means that a proxy works. Use HTTPS, and don't send passwords or session cookies through them.

To add tags, per-list check rules, and alerts for when the pool runs low, continue with [Build a pool that maintains itself](https://maglane.io/docs/learn/automate-a-pool/).
