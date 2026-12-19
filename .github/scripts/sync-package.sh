#!/usr/bin/env bash
# Validates a published ngx-mat-select-search semver, waits for it to appear on
# npm, installs it, builds the example app, and runs the Playwright E2E suite.
#
# Environment variables:
#   TARGET_VERSION - Published ngx-mat-select-search semver (strictly sanitized)
#   GITHUB_OUTPUT  - Optional GitHub Actions output file; receives sanitized `version`
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=.github/scripts/sanitize.sh
source "${SCRIPT_DIR}/sanitize.sh"

TARGET_VERSION="$(sanitize_semver "${TARGET_VERSION:?TARGET_VERSION must be set}" "TARGET_VERSION")"
OUTPUT_FILE=""
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  OUTPUT_FILE="$(sanitize_path "$GITHUB_OUTPUT" "GITHUB_OUTPUT")"
fi

for i in $(seq 1 24); do
  if npm view -- "ngx-mat-select-search@${TARGET_VERSION}" version >/dev/null 2>&1; then
    echo "Found ngx-mat-select-search@${TARGET_VERSION} on npm!"
    break
  fi
  if [ "$i" -eq 24 ]; then
    echo "::error::ngx-mat-select-search@${TARGET_VERSION} did not appear on npm in time"
    exit 1
  fi
  echo "Attempt ${i}: waiting for npm registry propagation..."
  sleep 5
done

npm ci
npm install --ignore-scripts -- "ngx-mat-select-search@^${TARGET_VERSION}"
RAW_INSTALLED_VERSION="$(node -p "require('./node_modules/ngx-mat-select-search/package.json').version")"
INSTALLED_VERSION="$(sanitize_semver "$RAW_INSTALLED_VERSION" "installed ngx-mat-select-search version")"
if [ "$INSTALLED_VERSION" != "$TARGET_VERSION" ]; then
  echo "::error::Resolved ngx-mat-select-search@${INSTALLED_VERSION} does not match requested TARGET_VERSION ${TARGET_VERSION}"
  exit 1
fi
npm run build
npx playwright install --with-deps chromium
E2E_SERVE_DIST=1 EXPECTED_LIB_VERSION="$TARGET_VERSION" npm run e2e

if [ -n "$OUTPUT_FILE" ]; then
  echo "version=${TARGET_VERSION}" >> "$OUTPUT_FILE"
fi
