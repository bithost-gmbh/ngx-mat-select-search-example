#!/usr/bin/env node
/**
 * Validates a published ngx-mat-select-search semver, waits for it to appear on
 * npm, installs it with `--ignore-scripts`, verifies the exact resolved version,
 * builds the example app, and runs the Playwright E2E suite.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { semver, writeOutputs } from './validate.mjs';

const targetVersion = semver(process.env['TARGET_VERSION'] || '', 'TARGET_VERSION', {
  allowBuild: false,
});

for (let attempt = 1; attempt <= 24; attempt++) {
  try {
    execFileSync('npm', ['view', '--', `ngx-mat-select-search@${targetVersion}`, 'version'], {
      stdio: 'ignore',
    });
    console.log(`Found ngx-mat-select-search@${targetVersion} on npm!`);
    break;
  } catch {
    if (attempt === 24) {
      console.error(`::error::ngx-mat-select-search@${targetVersion} did not appear on npm in time`);
      process.exit(1);
    }
    console.log(`Attempt ${attempt}: waiting for npm registry propagation...`);
    await delay(5000);
  }
}

execFileSync('npm', ['ci'], { stdio: 'inherit' });
execFileSync('npm', ['install', '--ignore-scripts', '--', `ngx-mat-select-search@^${targetVersion}`], {
  stdio: 'inherit',
});

const installedPkg = JSON.parse(
  fs.readFileSync('node_modules/ngx-mat-select-search/package.json', 'utf8')
);
const installedVersion = semver(installedPkg.version, 'installed ngx-mat-select-search version', {
  allowBuild: false,
});
if (installedVersion !== targetVersion) {
  console.error(
    `::error::Resolved ngx-mat-select-search@${installedVersion} does not match requested TARGET_VERSION ${targetVersion}`
  );
  process.exit(1);
}

execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
execFileSync('npx', ['playwright', 'install', '--with-deps', 'chromium'], { stdio: 'inherit' });
execFileSync('npm', ['run', 'e2e'], {
  stdio: 'inherit',
  env: { ...process.env, E2E_SERVE_DIST: '1', EXPECTED_LIB_VERSION: targetVersion },
});

writeOutputs({ version: targetVersion });
