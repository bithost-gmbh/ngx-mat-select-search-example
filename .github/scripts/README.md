# GitHub Actions Helper Scripts (`.github/scripts/`)

This directory holds the shell and Node.js helper scripts invoked by `.github/workflows/*.yml`.

## Security & Trust Model

**Only maintainers are trusted.**

1. **Zero secrets & least privilege**:
   - `ci.yml` runs on `pull_request` with `contents: read` and zero secrets; `deploy-pages` runs only on `push` to `master`.
   - `preview-and-e2e.yml` and `sync-package.yml` run only via `workflow_dispatch` (requiring maintainer write access or the repo-scoped `EXAMPLE_REPO_TOKEN`).
2. **Job-level isolation in `preview-and-e2e.yml`**:
   - When previewing a branch or external PR (`lib_ref: pull/<N>/head`) of `ngx-mat-select-search`, the untrusted library checkout and build run **only** in the isolated `pack-library` VM (`contents: read`, zero secrets), which uploads solely the packed `.tgz` artifact.
   - `build-preview` runs on a fresh VM, builds the live `/master/` site **first** from `master`, verifies the downloaded `.tgz` via `verify-tarball-safe.mjs` (package name `ngx-mat-select-search`, valid semver, and **zero** install lifecycle scripts), and installs it with `npm install --no-save --ignore-scripts`.
   - `deploy-preview` executes zero repository code.
3. **Strict input validation**:
   - Workflows pass inputs via `env:` variables (never inline `${{ ... }}` in `run:`), and scripts validate `subpath` and `version` against strict allowlists before use.

## Script Reference

| Script | Used By | Purpose |
|---|---|---|
| `verify-tarball-safe.mjs` | `build-preview-site.sh` | Verifies tarball `name === 'ngx-mat-select-search'`, valid semver (matching `EXPECTED_VERSION` if given), and no install lifecycle scripts. |
| `build-preview-site.sh` | `preview-and-e2e.yml` | Builds `/master/`, validates and installs the candidate `.tgz` with `--ignore-scripts`, builds `/<subpath>/`, writes `build-info.json`, and renders the root redirect page. |
| `wait-for-preview.sh` | `preview-and-e2e.yml` | Polls `<preview>/build-info.json` until the new `buildStamp` is live on GitHub Pages before running E2E. |
| `sync-package.sh` | `sync-package.yml` | Validates semver, waits for npm propagation, installs `ngx-mat-select-search@^<version>`, builds, and runs Playwright E2E. |
