#!/usr/bin/env node
/**
 * Polls the live GitHub Pages preview's `build-info.json` until it serves the
 * expected `buildStamp`, preventing Playwright E2E from testing stale CDN cache.
 */
import { setTimeout as delay } from 'node:timers/promises';
import { buildStamp, httpsUrl, subpath } from './validate.mjs';

const pageUrl = httpsUrl(process.env['PAGE_URL'] || '', 'PAGE_URL', {
  allowedHosts: ['bithost-gmbh.github.io'],
});
const sub = subpath(process.env['SUBPATH'] || '', 'SUBPATH');
const expectedStamp = buildStamp(process.env['EXPECTED_STAMP'] || '', 'EXPECTED_STAMP');

const infoUrl = httpsUrl(`${pageUrl.replace(/\/$/, '')}/${sub}/build-info.json`, 'INFO_URL', {
  allowedHosts: ['bithost-gmbh.github.io'],
});
console.log(`Waiting for ${infoUrl} to report buildStamp=${expectedStamp}`);

for (let attempt = 1; attempt <= 30; attempt++) {
  let stamp = '';
  try {
    const res = await fetch(`${infoUrl}?t=${Math.floor(Date.now() / 1000)}`, {
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.buildStamp === 'string') {
        stamp = buildStamp(data.buildStamp, 'remote buildStamp');
      }
    }
  } catch {
    // Retry until timeout
  }
  console.log(`Attempt ${attempt}: buildStamp='${stamp}'`);
  if (stamp === expectedStamp) {
    console.log('Live preview is serving the new build!');
    process.exit(0);
  }
  await delay(3000);
}

console.error(`::error::Live preview did not serve buildStamp=${expectedStamp} in time`);
process.exit(1);
