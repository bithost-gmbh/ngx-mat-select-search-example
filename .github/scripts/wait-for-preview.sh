#!/usr/bin/env bash
# Polls the live GitHub Pages preview's build-info.json until it serves the
# expected buildStamp, preventing Playwright E2E from testing stale CDN cache.
#
# Environment variables:
#   PAGE_URL       - Deployed GitHub Pages base URL
#   SUBPATH        - Preview subpath (validated lowercase slug)
#   EXPECTED_STAMP - Expected buildStamp written by build-preview-site.sh
set -euo pipefail

PAGE_URL="${PAGE_URL:?PAGE_URL must be set}"
SUBPATH="${SUBPATH:?SUBPATH must be set}"
EXPECTED_STAMP="${EXPECTED_STAMP:?EXPECTED_STAMP must be set}"

if ! [[ "$SUBPATH" =~ ^[a-z0-9][a-z0-9_-]*$ ]] || [ "$SUBPATH" = "master" ]; then
  echo "::error::Invalid SUBPATH: '${SUBPATH}'"
  exit 1
fi

BASE="${PAGE_URL%/}/${SUBPATH}"
INFO_URL="${BASE}/build-info.json"
echo "Waiting for ${INFO_URL} to report buildStamp=${EXPECTED_STAMP}"

for i in $(seq 1 30); do
  BODY="$(curl -fsSL -H 'Cache-Control: no-cache' "${INFO_URL}?t=$(date +%s)" 2>/dev/null || true)"
  STAMP="$(echo "$BODY" | jq -r '.buildStamp // empty' 2>/dev/null || true)"
  echo "Attempt ${i}: buildStamp='${STAMP}'"
  if [ "$STAMP" = "$EXPECTED_STAMP" ]; then
    echo "Live preview is serving the new build!"
    exit 0
  fi
  sleep 3
done

echo "::error::Live preview did not serve buildStamp=${EXPECTED_STAMP} in time"
exit 1
