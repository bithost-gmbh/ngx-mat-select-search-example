# GitHub Actions Helper Scripts (`.github/scripts/`)

This directory holds the zero-dependency Node.js (ESM) helper scripts invoked by `.github/workflows/*.yml`.

## Security & Trust Model

**Only maintainers are trusted.**

1. **Zero secrets & least privilege**:
   - `ci.yml` runs on `pull_request` with `contents: read` and zero secrets; `deploy-pages` runs only on `push` to `master`.
   - `preview-and-e2e.yml` and `sync-package.yml` run only via `workflow_dispatch` (requiring maintainer write access or the repo-scoped `EXAMPLE_REPO_TOKEN`).
2. **Job-level isolation in `preview-and-e2e.yml`**:
   - `pack-library` builds the untrusted `ngx-mat-select-search` `lib_ref` (verifying `HEAD == expected_sha` via `verify-head-sha.mjs` before `npm ci` when provided) in an isolated VM (`contents: read`, zero secrets, no cache) and uploads solely the packed `.tgz`.
   - `build-candidate-preview` runs on a separate isolated VM (no `master` cache, no `/master/` directory), verifies the `.tgz` via `verify-tarball-safe.mjs` (regular files only, zero duplicate paths, allowlisted library paths, `tslib`-only runtime dep, `@angular/material`-only semver `peerDependencies`, zero `scripts`/`bin`), installs with `npm install --no-save --ignore-scripts`, and uploads static `dist/browser` files only.
   - `assemble-preview-pages` runs on a clean trusted VM, builds `/master/` purely from `master` (never installing the candidate tarball), rejects symlinks in `candidate-example-dist`, and uploads the atomic Pages artifact.
   - `deploy-preview` executes zero repository code and shares the `pages-deploy` concurrency lock with `ci.yml`.
3. **Strict input validation & argv-only subprocess execution**:
   - Workflows pass inputs exclusively via `env:` variables (never inline `${{ ... }}` in `run:`).
   - All scripts validate inputs via `validate.mjs` (strict anchored ASCII regexes rejecting NUL bytes, CR/LF, control chars, non-ASCII, traversal `..`, leading `-` option injection, and disallowed URL hosts) and spawn subprocesses exclusively with `execFileSync` argv arrays.

## Script Reference

| Script | Used By | Purpose |
|---|---|---|
| `validate.mjs` | All `.github/scripts/*.mjs`, `e2e/serve-dist.mjs` | Shared zero-dependency input validators, `writeOutputs`, `findTarball`, and `assertNoSymlinks` helpers (identical across both repos). |
| `validate.test.mjs` | `ci.yml` (`node --test`) | Unit and adversarial test suite verifying `validate.mjs`, `verify-tarball-safe.mjs`, and `e2e/serve-dist.mjs` (`DIST_DIR` + path traversal). |
| `verify-tarball-safe.mjs` | `build-preview-site.mjs` | Validates tar archive entries (regular files/dirs only, zero duplicates, allowlisted `package/*` paths), `name === 'ngx-mat-select-search'`, semver, `tslib`-only runtime dep, `@angular/material`-only semver `peerDependencies`, and forbidden manifest fields. |
| `verify-head-sha.mjs` | `preview-and-e2e.yml` | TOCTOU guard asserting `git rev-parse HEAD === EXPECTED_SHA` before `npm ci`. |
| `validate-preview-inputs.mjs` | `preview-and-e2e.yml` | Validates `workflow_dispatch` inputs (`lib_ref`, `expected_sha`, `subpath`) before checkout. |
| `build-preview-site.mjs` | `preview-and-e2e.yml` | Verifies and installs the candidate `.tgz` with `--ignore-scripts --legacy-peer-deps` in an isolated VM, builds `/<subpath>/`, and writes `build-info.json`. |
| `assemble-preview-pages.mjs` | `preview-and-e2e.yml` | Builds `/master/` on a clean VM without the candidate `.tgz`, rejects symlinks in `candidate-dist`, and assembles `pages-site/`. |
| `wait-for-preview.mjs` | `preview-and-e2e.yml` | Polls `<preview>/build-info.json` via `fetch()` until the new `buildStamp` is live on GitHub Pages. |
| `run-live-e2e.mjs` | `preview-and-e2e.yml` | Validates live preview URL inputs and runs Playwright E2E against the deployed URL. |
| `sync-package.mjs` | `sync-package.yml` | Waits for npm propagation, installs `ngx-mat-select-search@^<version>` with `--ignore-scripts`, verifies exact resolved version, builds, and runs Playwright E2E. |
| `apply-sync-manifests.mjs` | `sync-package.yml` | Validates downloaded `package.json` and `package-lock.json` (regular non-symlink JSON matching expected semver) and applies them cleanly in `open-pr` without executing npm. |
| `apply-sync-manifests.test.mjs` | `ci.yml` (`node --test`) | Positive and adversarial test suite verifying `apply-sync-manifests.mjs`. |
