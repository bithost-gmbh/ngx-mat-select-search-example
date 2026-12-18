#!/usr/bin/env bash
# Builds the stable /master/ site and the candidate /<subpath>/ preview into
# an atomic GitHub Pages directory (`pages-site/`) inside a clean VM isolated
# from the untrusted candidate library build.
#
# Environment variables:
#   TGZ_DIR                - Directory containing the downloaded candidate *.tgz
#   INPUT_LIB_REF          - Git ref of ngx-mat-select-search that produced the tarball
#   INPUT_EXPECTED_VERSION - Optional expected semver to assert against tarball metadata
#   INPUT_SUBPATH          - Preview subpath (default: 'prerelease', never 'master')
#   INPUT_DEPLOY_PAGES     - 'true' to build combined GitHub Pages artifact, 'false' for local build
#   GITHUB_RUN_ID          - Workflow run ID (used for buildStamp)
#   GITHUB_RUN_ATTEMPT     - Workflow run attempt (used for buildStamp)
#   GITHUB_OUTPUT          - Path to GitHub Actions step output file
set -euo pipefail

TGZ_DIR="${TGZ_DIR:?TGZ_DIR must be set}"
SUBPATH="${INPUT_SUBPATH:-prerelease}"
DEPLOY_PAGES="${INPUT_DEPLOY_PAGES:-true}"

if ! [[ "$SUBPATH" =~ ^[a-z0-9][a-z0-9_-]*$ ]] || [ "$SUBPATH" = "master" ]; then
  echo "::error::Invalid subpath '${SUBPATH}'. Use lowercase alphanumeric/hyphen/underscore and not 'master'."
  exit 1
fi

TGZ="$(find "$TGZ_DIR" -maxdepth 1 -name '*.tgz' | head -n 1)"
if [ -z "$TGZ" ] || [ ! -f "$TGZ" ]; then
  echo "::error::No candidate tarball found in ${TGZ_DIR}"
  exit 1
fi

PACK_VERSION="$(TGZ_PATH="$TGZ" EXPECTED_VERSION="${INPUT_EXPECTED_VERSION:-}" node .github/scripts/verify-tarball-safe.mjs)"
echo "Verified candidate tarball: ngx-mat-select-search@${PACK_VERSION} (${TGZ})"

npm ci

# 1. Build stable /master/ BEFORE installing the candidate tarball so an untrusted
#    library tarball can never influence the live /master/ bundle.
if [ "$DEPLOY_PAGES" = "true" ]; then
  rm -rf pages-site
  mkdir -p pages-site/master "pages-site/${SUBPATH}"
  npm run build -- --base-href=/ngx-mat-select-search-example/master/
  cp -r dist/browser/. pages-site/master/
fi

# 2. Install the verified candidate tarball with lifecycle scripts disabled.
npm install --no-save --ignore-scripts "$TGZ"

if [ "$DEPLOY_PAGES" = "true" ]; then
  npm run build -- --base-href="/ngx-mat-select-search-example/${SUBPATH}/"
  cp -r dist/browser/. "pages-site/${SUBPATH}/"
  BUILD_STAMP="${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"
  BUILD_STAMP="$BUILD_STAMP" SUBPATH="$SUBPATH" PACK_VERSION="$PACK_VERSION" node -e "
    const fs = require('node:fs');
    fs.writeFileSync('pages-site/' + process.env.SUBPATH + '/build-info.json', JSON.stringify({
      libRef: process.env.INPUT_LIB_REF || '',
      version: process.env.PACK_VERSION,
      subpath: process.env.SUBPATH,
      buildStamp: process.env.BUILD_STAMP,
    }) + '\n');
  "
  sed "s/__SUBPATH__/${SUBPATH}/g" .github/pages/preview-index.html > pages-site/index.html
  echo "build_stamp=${BUILD_STAMP}" >> "$GITHUB_OUTPUT"
else
  npm run build
fi

echo "subpath=${SUBPATH}" >> "$GITHUB_OUTPUT"
echo "expected_version=${PACK_VERSION}" >> "$GITHUB_OUTPUT"
