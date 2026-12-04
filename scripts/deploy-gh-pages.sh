#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
SITE_DIR="$ROOT"
DIST_DIR="$SITE_DIR/dist"
DISTRIBUTION_DEFAULT="$ROOT/../maglane"
if [ ! -d "$DISTRIBUTION_DEFAULT" ] && [ -d "$ROOT/../magpie" ]; then
  DISTRIBUTION_DEFAULT="$ROOT/../magpie"
fi
DISTRIBUTION_INPUT="${MAGLANE_DISTRIBUTION_REPO:-${MAGPIE_DISTRIBUTION_REPO:-$DISTRIBUTION_DEFAULT}}"
deploy_push="${MAGLANE_DEPLOY_PUSH:-${MAGPIE_DEPLOY_PUSH:-1}}"
deploy_dry_run="${MAGLANE_DEPLOY_DRY_RUN:-${MAGPIE_DEPLOY_DRY_RUN:-0}}"

cd "$SITE_DIR"

npm run build

main_js="$(awk -F'"' '/<script type="module" crossorigin src="\/assets\/.*\.js"/ { print $4; exit }' "$DIST_DIR/index.html")"
main_css="$(awk -F'"' '/<link rel="stylesheet" crossorigin href="\/assets\/.*\.css"/ { print $4; exit }' "$DIST_DIR/index.html")"
if [ -n "$main_js" ] && [ ! -f "$DIST_DIR/${main_js#/}" ]; then
  echo "Deploy aborted: missing referenced JS asset $main_js"
  exit 1
fi
if [ -n "$main_css" ] && [ ! -f "$DIST_DIR/${main_css#/}" ]; then
  echo "Deploy aborted: missing referenced CSS asset $main_css"
  exit 1
fi

if ! distribution_repo="$(git -C "$DISTRIBUTION_INPUT" rev-parse --show-toplevel 2>/dev/null)"; then
  echo "Distribution repository not found: $DISTRIBUTION_INPUT" >&2
  echo "Clone maglane-io/maglane beside this repository or set MAGLANE_DISTRIBUTION_REPO." >&2
  exit 1
fi

publisher="$distribution_repo/scripts/publish-pages-artifact.sh"
if [ ! -f "$publisher" ]; then
  echo "Pages publisher not found: $publisher" >&2
  exit 1
fi

# Pass the resolved settings to publishers in both current and older checkouts.
MAGLANE_DEPLOY_PUSH="$deploy_push" \
  MAGLANE_DEPLOY_DRY_RUN="$deploy_dry_run" \
  MAGPIE_DEPLOY_PUSH="$deploy_push" \
  MAGPIE_DEPLOY_DRY_RUN="$deploy_dry_run" \
  bash "$publisher" "$DIST_DIR" root "Deploy Maglane website"
