#!/usr/bin/env bash
# Polls the live GitHub Pages preview's build-info.json until it serves the
# expected buildStamp, preventing Playwright E2E from testing stale CDN cache.
#
# Environment variables:
#   PAGE_URL       - Deployed GitHub Pages base URL
#   SUBPATH        - Preview subpath (validated lowercase slug)
#   EXPECTED_STAMP - Expected buildStamp written by build-preview-site.sh
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=.github/scripts/sanitize.sh
source "${SCRIPT_DIR}/sanitize.sh"

PAGE_URL="$(sanitize_https_url "${PAGE_URL:?PAGE_URL must be set}" "PAGE_URL" "bithost-gmbh.github.io")"
SUBPATH="$(sanitize_subpath "${SUBPATH:?SUBPATH must be set}" "SUBPATH")"
EXPECTED_STAMP="$(sanitize_build_stamp "${EXPECTED_STAMP:?EXPECTED_STAMP must be set}" "EXPECTED_STAMP")"

INFO_URL="$(sanitize_https_url "${PAGE_URL%/}/${SUBPATH}/build-info.json" "INFO_URL" "bithost-gmbh.github.io")"
echo "Waiting for ${INFO_URL} to report buildStamp=${EXPECTED_STAMP}"

for i in $(seq 1 30); do
  TS="$(sanitize_digits "$(date +%s)" "timestamp" 1 20 true)"
  BODY="$(curl -fsSL -H 'Cache-Control: no-cache' -- "${INFO_URL}?t=${TS}" 2>/dev/null || true)"
  RAW_STAMP="$(printf '%s' "$BODY" | jq -r '.buildStamp // empty' 2>/dev/null || true)"
  STAMP=""
  if [ -n "$RAW_STAMP" ]; then
    STAMP="$(sanitize_build_stamp "$RAW_STAMP" "remote buildStamp" 2>/dev/null || true)"
  fi
  echo "Attempt ${i}: buildStamp='${STAMP}'"
  if [ "$STAMP" = "$EXPECTED_STAMP" ]; then
    echo "Live preview is serving the new build!"
    exit 0
  fi
  sleep 3
done

echo "::error::Live preview did not serve buildStamp=${EXPECTED_STAMP} in time"
exit 1
