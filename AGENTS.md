# AGENTS.md — `ngx-mat-select-search-example`

Guidance for AI coding agents and maintainers working in `bithost-gmbh/ngx-mat-select-search-example`.

## Role of This Repository

This standalone Angular application serves four purposes for `bithost-gmbh/ngx-mat-select-search`:

1. **Live StackBlitz demo**: StackBlitz loads directly from `master`.
2. **Online pre-release preview host**: `.github/workflows/preview-and-e2e.yml` builds a candidate `ngx-mat-select-search` tarball into this app, deploys it to GitHub Pages under `/prerelease/` (`https://bithost-gmbh.github.io/ngx-mat-select-search-example/prerelease/`) while keeping `/master/` (`https://bithost-gmbh.github.io/ngx-mat-select-search-example/master/`) intact, waits for `prerelease/build-info.json` propagation, and runs Playwright E2E against the live `/prerelease/` URL.
3. **Playwright E2E test suite**: `e2e/select-search.spec.ts` exercises all core `ngx-mat-select-search` flows (single select, multi-select preservation, custom clear icon, custom no-entries-found, option groups, server-side search, toggle-all checkbox, and keyboard navigation).
4. **Historical Angular compatibility testbed**: `ngx-mat-select-search`'s `.github/workflows/compat-matrix.yml` checks out historical commits from this repo to build and E2E-test candidate library tarballs across older Angular majors:
   - Angular 21: `59948ee`
   - Angular 20: `b949413`
   - Angular 19: `538f252`
   - Angular 18: `296cab4`
   - Angular 17: `31ecf7c`
   - **Never force-push or rewrite `master` history**, as those commit SHAs are referenced directly by the compatibility matrix workflow.

## Local Commands

```bash
npm ci
npm run build                                    # Production build (dist/browser)
npm run build.ci                                 # Production build with /master/ GitHub Pages base-href
E2E_SERVE_DIST=1 npm run e2e                     # Serve dist/browser locally and run Playwright E2E
BASE_URL=https://bithost-gmbh.github.io/ngx-mat-select-search-example/prerelease/ npm run e2e
```

Optional E2E environment variables:
- `BASE_URL`: Test against an already-running or deployed URL without launching a local server.
- `E2E_SERVE_DIST=1`: Serve the built `dist/browser` bundle via `e2e/serve-dist.mjs` instead of `ng serve`.
- `DIST_DIR`: Optional custom directory for `e2e/serve-dist.mjs` to serve (defaults to `dist/browser`).
- `EXPECTED_LIB_VERSION`: Assert that the rendered `.version-info` banner displays a specific `ngx-mat-select-search` version.
- `CHROME_BIN`: Optional path to a preinstalled Chromium/Chrome executable.

## Workflows

- `.github/workflows/ci.yml`: Runs production build + local Playwright E2E on PRs and `master`, and deploys `master` to GitHub Pages.
- `.github/workflows/preview-and-e2e.yml`: Dispatched by `ngx-mat-select-search`'s `release.yml` (or manually) to build a candidate `lib_ref`, deploy the online GitHub Pages preview, and run Playwright E2E against the live URL.
- `.github/workflows/sync-package.yml`: Dispatched after an npm publish to install the newly published `ngx-mat-select-search` version, verify build + E2E, and open a PR updating `master` (and StackBlitz).
