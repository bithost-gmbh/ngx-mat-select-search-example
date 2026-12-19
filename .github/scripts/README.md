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
3. **Copy-only allowlist input sanitization (no regex-only validation)**:
   - Workflows pass inputs via `env:` variables (never inline `${{ ... }}` in `run:`).
   - All `.mjs` and `.sh` scripts reconstruct inputs character-by-character from explicit ASCII allowlists via `sanitize.mjs` (immutable canonical character `Map`s) and `sanitize.sh` (`LC_ALL=C tr -cd` with trailing sentinel to prevent newline stripping), failing closed on NUL bytes, control characters, Unicode lookalikes, traversal segments (`..`), leading `-` option injection, and disallowed URL hosts.

## Script Reference

| Script | Used By | Purpose |
|---|---|---|
| `sanitize.mjs` | `verify-tarball-safe.mjs`, `apply-sync-manifests.mjs`, `e2e/serve-dist.mjs` | Zero-dependency ESM copy-by-allowlist sanitization library reconstructing inputs char-by-char from immutable lookup `Map`s. |
| `sanitize.sh` | All `.github/scripts/*.sh` & workflow `run:` steps | Zero-dependency Bash copy-by-allowlist sanitization library using `LC_ALL=C tr -cd` with a trailing sentinel byte. |
| `sanitize.test.mjs` | `ci.yml` (`node --test`) | Zero-dependency positive and adversarial test suite verifying `sanitize.mjs`, `sanitize.sh`, and `verify-tarball-safe.mjs`. |
| `verify-tarball-safe.mjs` | `build-preview-site.sh` | Verifies tar archive entries via copy-by-allowlist (regular files/dirs only, zero duplicate paths, allowlisted `package/*` paths), `name === 'ngx-mat-select-search'`, valid semver, `tslib`-only runtime dep, `@angular/material`-only semver `peerDependencies`, and zero `scripts`/`bin`/`directories`/`schematics`. |
| `build-preview-site.sh` | `preview-and-e2e.yml` | Sanitizes inputs, validates and installs the candidate `.tgz` with `--ignore-scripts --legacy-peer-deps` in an isolated VM, builds `/<subpath>/`, and writes `build-info.json`. |
| `assemble-preview-pages.sh` | `preview-and-e2e.yml` | Builds `/master/` on a clean VM without the candidate `.tgz`, rejects symlinks in `candidate-dist`, and assembles `pages-site/`. |
| `wait-for-preview.sh` | `preview-and-e2e.yml` | Polls `<preview>/build-info.json` until the new `buildStamp` is live on GitHub Pages before running E2E. |
| `sync-package.sh` | `sync-package.yml` | Sanitizes semver, waits for npm propagation, installs `ngx-mat-select-search@^<version>` with `--ignore-scripts`, verifies exact resolved version, builds, runs Playwright E2E, and emits sanitized `version` output. |
| `apply-sync-manifests.mjs` | `sync-package.yml` | Validates downloaded `package.json` and `package-lock.json` (regular non-symlink JSON matching expected semver) and applies them cleanly in `open-pr` without executing npm. |
| `apply-sync-manifests.test.mjs` | `ci.yml` (`node --test`) | Positive and adversarial test suite verifying `apply-sync-manifests.mjs`. |
