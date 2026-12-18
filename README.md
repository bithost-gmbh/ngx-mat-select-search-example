# MatSelectSearchExample

Example usage of [https://github.com/bithost-gmbh/ngx-mat-select-search](https://github.com/bithost-gmbh/ngx-mat-select-search).

- **StackBlitz**: [https://stackblitz.com/github/bithost-gmbh/ngx-mat-select-search-example](https://stackblitz.com/github/bithost-gmbh/ngx-mat-select-search-example?file=src%2Fapp%2Fapp.component.html)
- **GitHub Pages Preview**: [https://bithost-gmbh.github.io/ngx-mat-select-search-example/](https://bithost-gmbh.github.io/ngx-mat-select-search-example/)

## Development server

Run `npm start` for a dev server. Navigate to `http://localhost:4200/`.

## Build

Run `npm run build` to build the production bundle into `dist/browser/`.

## Running end-to-end tests

Run Playwright E2E tests against the local production build:

```bash
npm run build
E2E_SERVE_DIST=1 npm run e2e
```

Or run against a deployed URL (such as the GitHub Pages preview):

```bash
BASE_URL=https://bithost-gmbh.github.io/ngx-mat-select-search-example/ npm run e2e
```

See [AGENTS.md](AGENTS.md) for how this repository integrates with `ngx-mat-select-search`'s release and Angular compatibility pipelines.
