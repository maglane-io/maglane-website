---
title: "Moving a file-based mubeng proxy pool to Maglane"
description: "Convert a mubeng proxies.txt file for Maglane, configure protocol checks and rotating listeners, and see what behaves differently after switching."
slug: "moving-mubeng-proxy-pool-to-maglane"
date: "2026-12-06"
updated: "2026-12-06"
author: "Kuucheen"
authorUrl: "https://github.com/Kuucheen"
tags: ["migration", "mubeng", "proxy-pool", "tutorial"]
order: 3
---

> Tested with mubeng v0.23.0 and Maglane v2.2.0, December 2026.

If you started with `mubeng -a :8080 -f proxies.txt`, you probably liked how fast it gets out of the way. A single Go binary and a text file are hard to beat for one local job. The friction starts later, when two crawlers share the same pool, teammates copy `proxies.txt` around by hand, or a dead provider sits in the list until someone remembers to run `mubeng -c`.

Moving that pool into Maglane takes about ten minutes. Most of the work is converting the file format once and setting up checks that match your upstream protocols.

## When to stay on mubeng

Maglane runs PostgreSQL, Redis, a Go backend, and an Angular dashboard under Docker Compose. Keep mubeng if your setup relies on any of these:

- One-off local runs or security tools like `ffuf`, Burp Suite, or OWASP ZAP where `-f proxies.txt -w` is faster to spin up and throw away.
- Upstream `https://` proxies that require TLS to the proxy itself.
- Amazon API Gateway rotation (`aws://...` lines).
- Per-request dynamic credentials such as `socks5://{{uint32}}:{{uint32}}@127.0.0.1:9050` for Tor stream isolation.
- In-proxy HTTP retries via `--rotate-on-error`. Maglane does not retry failed target requests; your client handles retries.

## 1. Convert `proxies.txt`

mubeng expects URL lines with a scheme and percent-encoded credentials (`http://alice:p%40ss@gw1.provider.example:8080`). Maglane's importer ([Managing Proxies](https://maglane.io/docs/user-guide/proxies/)) expects scheme-less lines like `host:port`, `user:pass@host:port`, or `[ipv6]:port`. It splits credentials on the last `@` and then the first `:`, and stores username and password literally without percent-decoding.

That means stripping `http://` with `sed` breaks any password containing `%40` or `%3A`. mubeng's `https://` scheme opens TLS to the proxy itself, while Maglane connects to `http` and `https` upstreams over plain TCP, so those lines belong on mubeng. The script below drops the scheme, percent-decodes credentials, skips `https://`, `aws://`, and `{{...}}` template lines (plus the rare username that contains `:` after decoding, which Maglane would split in the wrong place), writes one file per protocol (`maglane-http.txt`, `maglane-socks4.txt`, `maglane-socks5.txt`), and logs skipped entries by line number only.

Save this as `convert_mubeng.py` and run `python3 convert_mubeng.py proxies.txt`:

```python
import os, sys
from urllib.parse import unquote, urlsplit

os.umask(0o077)
schemes = {"http": "http", "socks4": "socks4", "socks4a": "socks4", "socks5": "socks5"}
buckets = {}

with open(sys.argv[1], encoding="utf-8") as fh:
    for lineno, raw in enumerate(fh, 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        scheme = line.split("://", 1)[0].lower() if "://" in line else ""
        if "{{" in line or "}}" in line or scheme not in schemes:
            print(f"line {lineno}: skipped", file=sys.stderr)
            continue
        p = urlsplit(line)
        try:
            host, port = p.hostname, p.port
        except ValueError:
            host, port = None, None
        user, pw = unquote(p.username or ""), unquote(p.password or "")
        bad_auth = "@" in p.netloc and (not user or not pw or ":" in user
                                        or any(c in user + pw for c in "\r\n"))
        if not host or not port or bad_auth:
            print(f"line {lineno}: skipped", file=sys.stderr)
            continue
        endpoint = f"[{host}]:{port}" if ":" in host else f"{host}:{port}"
        auth = f"{user}:{pw}@" if user else ""
        buckets.setdefault(schemes[scheme], []).append(f"{auth}{endpoint}")

for proto, lines in sorted(buckets.items()):
    with open(f"maglane-{proto}.txt", "w", encoding="utf-8") as out:
        out.write("\n".join(lines) + "\n")
```

If your `proxies.txt` uses environment placeholders like `{{PROXY_PASS}}`, expand them before running the script. `os.umask(0o077)` ensures the generated files are readable only by your user, and you can remove them as soon as the import finishes.

## 2. Import the converted files

Start Maglane using the [installation guide](https://maglane.io/docs/getting-started/installation/) if it is not running yet. If your list mixes HTTP and SOCKS proxies, create workspace tags first (for example `http-pool` and `socks5-pool`) in **Proxies → Manage tags** so you can attach protocol-specific check rules next.

Upload each generated file from **Proxies → Add Proxies** in the dashboard, or import it through `POST /api/addProxies` ([REST: proxies](https://maglane.io/docs/api/rest-proxies/)):

```bash
curl --silent --show-error --fail-with-body \
  -H "Authorization: Bearer $MAGLANE_TOKEN" \
  -H "X-Workspace-ID: $MAGLANE_WORKSPACE_ID" \
  -F 'file=@maglane-http.txt' \
  "$MAGLANE_ORIGIN/api/addProxies?tagId=$HTTP_TAG_ID"
```

Check `details.invalidFormatCount`, `details.invalidAddressCount`, and `details.blacklistedCount` in the JSON response. Repeat for `maglane-socks4.txt` and `maglane-socks5.txt` with their matching tags, then delete the temporary text files.

## 3. Set protocol checks

Open **Checker Settings** (`/checker/settings`). Under **Default**, turn on the TCP protocol that matches your main pool (for example `http` over TCP, plus `https` over TCP if you want Maglane to verify HTTP `CONNECT` tunneling through those proxies). mubeng defaults to `-t 30s`; in Maglane, `5000` to `10000` ms is a reasonable starting timeout.

For a mixed pool, add a **Replace** rule in [Checker and Judges](https://maglane.io/docs/user-guide/checker-and-judges/) for your `socks5-pool` tag with `socks5` over TCP enabled. That keeps the checker from testing SOCKS5 endpoints as HTTP. If you previously relied on `mubeng --remove-on-error`, enable Maglane's automatic failure action under Checker Settings and set it to **Pause** (or **Delete**) after a fixed number of consecutive failed cycles.

Wait for the checker to run through the pool, or trigger **Check now** on a couple of entries in `/proxies` to verify your judge works. See [Your first proxy workflow](https://maglane.io/docs/learn/first-proxy/) if a route stays unchecked or fails.

## 4. Create a rotating listener and point clients at it

To replace `mubeng -a :8080 -A user:pass -f proxies.txt`, open **Rotating Proxies** (`/rotating`) or call `POST /api/rotatingProxies` ([REST: rotating proxies](https://maglane.io/docs/api/rest-rotating-proxies/)). Pick `http` or `socks5` over `tcp` for the listener, match the upstream protocol to what you enabled in Checker Settings, and turn on listener authentication with your client credentials.

Maglane assigns a listener port such as `20000`. Verify it with `curl` before pointing any crawler at it:

```bash
curl --fail --show-error --max-time 30 \
  --proxy http://127.0.0.1:20000 \
  --proxy-user crawler-user \
  https://example.com/
```

Once that returns a response, point your clients at `http://crawler-user:<password>@<maglane-host>:20000`. If you run Scrapy, follow the [Scrapy integration guide](https://maglane.io/docs/integrations/scrapy/) to wire up listener auth and retries.

## What behaves differently

| Behavior | mubeng `v0.23.0` | Maglane `v2.2.0` |
| --- | --- | --- |
| Continuous background checks | {{no}} manual `-c` or reactive `--remove-on-error` | {{yes}} scheduled judge checks with auto-Pause or Delete |
| Proxy-layer HTTP retries | {{yes}} `--rotate-on-error` | {{no}} client retries against the next healthy route |
| Live file watch (`-w`) | {{yes}} reloads `-f` on disk | {{no}} manage routes via UI or REST/GraphQL API |
| Pool alerts & check history | {{no}} terminal (`-v`) or log file (`-o`) | {{yes}} web UI, metrics, email/Slack/Discord/webhooks |
| Rotation | `-m sequent` or `-m random`, every `-r N` requests | ID-order cursor per fresh request or connection; open tunnels keep their upstream |

Before you shut mubeng down, check your client's retry settings. Maglane does not retry failed target requests for you. A retry on a fresh connection gets the next healthy upstream, while an open `CONNECT` or SOCKS tunnel stays on its upstream until it closes.
