#!/usr/bin/env bash
# Validates and installs the candidate ngx-mat-select-search .tgz into an
# isolated VM (where /master/ does NOT exist) and builds ONLY the candidate
# example app bundle into dist/browser/.
#
# Environment variables:
#   TGZ_DIR                - Directory containing the downloaded candidate *.tgz
#   INPUT_LIB_REF          - Git ref of ngx-mat-select-search that produced the tarball
#   INPUT_EXPECTED_VERSION - Optional expected semver to assert against tarball metadata
#   INPUT_SUBPATH          - Preview subpath (default: 'prerelease', never 'master')
#   INPUT_DEPLOY_PAGES     - 'true' for GitHub Pages preview build, 'false' for local E2E build
#   GITHUB_RUN_ID          - Workflow run ID (used for buildStamp)
#   GITHUB_RUN_ATTEMPT     - Workflow run attempt (used for buildStamp)
#   GITHUB_OUTPUT          - Path to GitHub Actions step output file
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=.github/scripts/sanitize.sh
source "${SCRIPT_DIR}/sanitize.sh"

TGZ_DIR="$(sanitize_path "${TGZ_DIR:?TGZ_DIR must be set}" "TGZ_DIR")"
SUBPATH="$(sanitize_subpath "${INPUT_SUBPATH:-prerelease}" "INPUT_SUBPATH")"
DEPLOY_PAGES="$(sanitize_bool "${INPUT_DEPLOY_PAGES:-true}" "INPUT_DEPLOY_PAGES")"

LIB_REF_CLEAN=""
if [ -n "${INPUT_LIB_REF:-}" ]; then
  LIB_REF_CLEAN="$(sanitize_git_ref "$INPUT_LIB_REF" "INPUT_LIB_REF")"
fi

EXPECTED_VERSION_CLEAN=""
if [ -n "${INPUT_EXPECTED_VERSION:-}" ]; then
  EXPECTED_VERSION_CLEAN="$(sanitize_semver "$INPUT_EXPECTED_VERSION" "INPUT_EXPECTED_VERSION")"
fi

OUTPUT_FILE=""
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  OUTPUT_FILE="$(sanitize_path "$GITHUB_OUTPUT" "GITHUB_OUTPUT")"
fi

RAW_TGZ="$(find "$TGZ_DIR" -maxdepth 1 -name '*.tgz' | head -n 1)"
if [ -z "$RAW_TGZ" ]; then
  echo "::error::No candidate tarball found in ${TGZ_DIR}"
  exit 1
fi
TGZ="$(sanitize_tarball_name "$RAW_TGZ" "TGZ")"
if [ ! -f "$TGZ" ]; then
  echo "::error::Candidate tarball not found: ${TGZ}"
  exit 1
fi

RAW_PACK_VERSION="$(TGZ_PATH="$TGZ" EXPECTED_VERSION="$EXPECTED_VERSION_CLEAN" node -- "${SCRIPT_DIR}/verify-tarball-safe.mjs")"
PACK_VERSION="$(sanitize_semver "$RAW_PACK_VERSION" "PACK_VERSION")"
echo "Verified candidate tarball: ngx-mat-select-search@${PACK_VERSION} (${TGZ})"

npm ci
npm install --no-save --ignore-scripts --legacy-peer-deps -- "$TGZ"

if [ "$DEPLOY_PAGES" = "true" ]; then
  npm run build -- --base-href="/ngx-mat-select-search-example/${SUBPATH}/"
  RUN_ID="$(sanitize_digits "${GITHUB_RUN_ID:?GITHUB_RUN_ID must be set}" "GITHUB_RUN_ID" 1 20 true)"
  RUN_ATTEMPT="$(sanitize_digits "${GITHUB_RUN_ATTEMPT:?GITHUB_RUN_ATTEMPT must be set}" "GITHUB_RUN_ATTEMPT" 1 10 true)"
  BUILD_STAMP="$(sanitize_build_stamp "${RUN_ID}-${RUN_ATTEMPT}" "BUILD_STAMP")"
  LIB_REF="$LIB_REF_CLEAN" BUILD_STAMP="$BUILD_STAMP" SUBPATH="$SUBPATH" PACK_VERSION="$PACK_VERSION" node -e "
    const fs = require('node:fs');
    fs.writeFileSync('dist/browser/build-info.json', JSON.stringify({
      libRef: process.env.LIB_REF || '',
      version: process.env.PACK_VERSION,
      subpath: process.env.SUBPATH,
      buildStamp: process.env.BUILD_STAMP,
    }) + '\n');
  "
  if [ -n "$OUTPUT_FILE" ]; then
    echo "build_stamp=${BUILD_STAMP}" >> "$OUTPUT_FILE"
  fi
else
  npm run build
fi

if [ -n "$OUTPUT_FILE" ]; then
  {
    echo "subpath=${SUBPATH}"
    echo "expected_version=${PACK_VERSION}"
  } >> "$OUTPUT_FILE"
fi
