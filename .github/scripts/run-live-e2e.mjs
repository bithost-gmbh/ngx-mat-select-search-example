#!/usr/bin/env node
/**
 * Validates live preview URL inputs and runs the Playwright E2E suite against
 * the deployed GitHub Pages preview URL.
 */
import { execFileSync } from 'node:child_process';
import { httpsUrl, semver, subpath } from './validate.mjs';

const pageUrl = httpsUrl(process.env['PAGE_URL'] || '', 'PAGE_URL', {
  allowedHosts: ['bithost-gmbh.github.io'],
});
const sub = subpath(process.env['SUBPATH'] || '', 'SUBPATH');
const expectedVersion = process.env['EXPECTED_LIB_VERSION']
  ? semver(process.env['EXPECTED_LIB_VERSION'], 'EXPECTED_LIB_VERSION', { allowBuild: false })
  : '';

const baseUrl = httpsUrl(`${pageUrl.replace(/\/$/, '')}/${sub}/`, 'BASE_URL', {
  allowedHosts: ['bithost-gmbh.github.io'],
});
console.log(`Running Playwright E2E against ${baseUrl}`);

const env = { ...process.env, BASE_URL: baseUrl };
if (expectedVersion) env['EXPECTED_LIB_VERSION'] = expectedVersion;

execFileSync('npm', ['run', 'e2e'], { stdio: 'inherit', env });
