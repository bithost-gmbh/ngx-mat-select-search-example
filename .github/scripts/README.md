# GitHub Actions Helper Scripts (`.github/scripts/`)

This directory holds the shell and Node.js helper scripts invoked by `.github/workflows/*.yml`.

## Security & Trust Model

**Only maintainers are trusted.**

1. **Zero secrets & least privilege**:
   - `ci.yml` runs on `pull_request` with `contents: read` and zero secrets; `deploy-pages` runs only on `push` to `master`.
   - `preview-and-e2e.yml` and `sync-package.yml` run only via `workflow_dispatch` (requiring maintainer write access or the repo-scoped `EXAMPLE_REPO_TOKEN`).
2. **Job-level isolation in `preview-and-e2e.yml`**:
   - `pack-library` builds the untrusted `ngx-mat-select-search` `lib_ref` (verifying `HEAD == expected_sha` before `npm ci` when provided) in an isolated VM (`contents: read`, zero secrets, no cache) and uploads solely the packed `.tgz`.
   - `build-candidate-preview` runs on a separate isolated VM (no `master` cache, no `/master/` directory), verifies the `.tgz` via `verify-tarball-safe.mjs` (regular files only, allowlisted library paths, `tslib`-only runtime dependency, zero `scripts`/`bin`), installs with `npm install --no-save --ignore-scripts`, and uploads static `dist/browser` files only.
   - `assemble-preview-pages` runs on a clean trusted VM, builds `/master/` purely from `master` (never installing the candidate tarball), rejects symlinks in `candidate-example-dist`, and uploads the atomic Pages artifact.
   - `deploy-preview` executes zero repository code and shares the `pages-deploy` concurrency lock with `ci.yml`.
3. **Strict input validation**:
   - Workflows pass inputs via `env:` variables (never inline `${{ ... }}` in `run:`), and scripts validate `subpath`, `expected_sha`, and `version` against strict allowlists before use.

## Script Reference

| Script | Used By | Purpose |
|---|---|---|
| `verify-tarball-safe.mjs` | `build-preview-site.sh` | Verifies tar archive has regular files/dirs only under allowlisted `package/*` paths, `name === 'ngx-mat-select-search'`, valid semver, `tslib`-only dependency, and zero `scripts`/`bin`. |
| `build-preview-site.sh` | `preview-and-e2e.yml` | Validates and installs the candidate `.tgz` with `--ignore-scripts` in an isolated VM, builds `/<subpath>/`, and writes `build-info.json`. |
| `assemble-preview-pages.sh` | `preview-and-e2e.yml` | Builds `/master/` on a clean VM without the candidate `.tgz`, rejects symlinks in `candidate-dist`, and assembles `pages-site/`. |
| `wait-for-preview.sh` | `preview-and-e2e.yml` | Polls `<preview>/build-info.json` until the new `buildStamp` is live on GitHub Pages before running E2E. |
| `sync-package.sh` | `sync-package.yml` | Validates semver, waits for npm propagation, installs `ngx-mat-select-search@^<version>`, builds, and runs Playwright E2E. |
