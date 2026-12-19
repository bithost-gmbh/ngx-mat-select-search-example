#!/usr/bin/env bash
# Assembles the atomic GitHub Pages directory (`pages-site/`) on a clean trusted
# VM: builds `/master/` purely from `master` (never installing the candidate
# tarball) and copies symlink-checked static files from CANDIDATE_DIST_DIR into
# `pages-site/<SUBPATH>/`.
#
# Environment variables:
#   CANDIDATE_DIST_DIR - Directory containing static dist/browser files from build-candidate-preview
#   SUBPATH            - Validated preview subpath (never 'master')
#   OUT_DIR            - Output directory for combined Pages artifact (default: 'pages-site')
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=.github/scripts/sanitize.sh
source "${SCRIPT_DIR}/sanitize.sh"

CANDIDATE_DIST_DIR="$(sanitize_path "${CANDIDATE_DIST_DIR:?CANDIDATE_DIST_DIR must be set}" "CANDIDATE_DIST_DIR")"
SUBPATH="$(sanitize_subpath "${SUBPATH:?SUBPATH must be set}" "SUBPATH")"
OUT_DIR="$(sanitize_path "${OUT_DIR:-pages-site}" "OUT_DIR")"

if [ ! -f "${CANDIDATE_DIST_DIR}/index.html" ]; then
  echo "::error::Expected index.html inside CANDIDATE_DIST_DIR (${CANDIDATE_DIST_DIR})"
  exit 1
fi

if [ -n "$(find "$CANDIDATE_DIST_DIR" -type l -print -quit)" ]; then
  echo "::error::Refusing candidate preview artifact containing symbolic links"
  exit 1
fi

rm -rf -- "$OUT_DIR"
mkdir -p -- "${OUT_DIR}/master" "${OUT_DIR}/${SUBPATH}"

npm ci
npm run build -- --base-href=/ngx-mat-select-search-example/master/
cp -r -- dist/browser/. "${OUT_DIR}/master/"

cp -r -- "${CANDIDATE_DIST_DIR}/." "${OUT_DIR}/${SUBPATH}/"
sed "s/__SUBPATH__/${SUBPATH}/g" .github/pages/preview-index.html > "${OUT_DIR}/index.html"
