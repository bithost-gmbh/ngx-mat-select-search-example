#!/usr/bin/env bash
# Validates a published ngx-mat-select-search semver, waits for it to appear on
# npm, installs it, builds the example app, and runs the Playwright E2E suite.
#
# Environment variables:
#   TARGET_VERSION - Published ngx-mat-select-search semver (strictly validated)
set -euo pipefail

TARGET_VERSION="${TARGET_VERSION:?TARGET_VERSION must be set}"
if ! [[ "$TARGET_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "::error::Invalid semver TARGET_VERSION: '${TARGET_VERSION}'"
  exit 1
fi

for i in $(seq 1 24); do
  if npm view "ngx-mat-select-search@${TARGET_VERSION}" version >/dev/null 2>&1; then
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
npm install "ngx-mat-select-search@^${TARGET_VERSION}"
npm run build
npx playwright install --with-deps chromium
E2E_SERVE_DIST=1 EXPECTED_LIB_VERSION="$TARGET_VERSION" npm run e2e
