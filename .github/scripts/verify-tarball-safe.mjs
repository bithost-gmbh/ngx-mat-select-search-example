#!/usr/bin/env node
/**
 * Validates a candidate ngx-mat-select-search .tgz tarball before it is installed
 * into the example app:
 * - Asserts package name is strictly `ngx-mat-select-search`
 * - Asserts package version is valid semver (and matches EXPECTED_VERSION if set)
 * - Refuses any tarball declaring install lifecycle scripts (`preinstall`, `install`,
 *   `postinstall`, `prepare`, `prepublish`, `prepublishOnly`)
 *
 * Usage:
 *   TGZ_PATH=/path/to/pkg.tgz [EXPECTED_VERSION=9.1.0] node .github/scripts/verify-tarball-safe.mjs
 *
 * Outputs the validated version to stdout (single line).
 */
import { execFileSync } from 'node:child_process';

const tgzPath = process.env.TGZ_PATH;
if (!tgzPath) {
  console.error('TGZ_PATH must be set');
  process.exit(1);
}

const raw = execFileSync('tar', ['-xOf', tgzPath, 'package/package.json'], {
  encoding: 'utf8',
});
const pkg = JSON.parse(raw);

if (pkg.name !== 'ngx-mat-select-search') {
  console.error(`Refusing unexpected package name: ${pkg.name}`);
  process.exit(1);
}

const semverRe = /^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$/;
if (typeof pkg.version !== 'string' || !semverRe.test(pkg.version)) {
  console.error(`Invalid semver in tarball package.json: ${pkg.version}`);
  process.exit(1);
}

const expectedVersion = (process.env.EXPECTED_VERSION || '').trim();
if (expectedVersion) {
  if (!semverRe.test(expectedVersion)) {
    console.error(`Invalid EXPECTED_VERSION: ${expectedVersion}`);
    process.exit(1);
  }
  if (pkg.version !== expectedVersion) {
    console.error(`Tarball version '${pkg.version}' does not match EXPECTED_VERSION '${expectedVersion}'`);
    process.exit(1);
  }
}

const forbiddenScripts = [
  'preinstall',
  'install',
  'postinstall',
  'prepare',
  'prepublish',
  'prepublishOnly',
];
const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
for (const hook of forbiddenScripts) {
  if (hook in scripts) {
    console.error(`Refusing tarball containing forbidden lifecycle script '${hook}'`);
    process.exit(1);
  }
}

process.stdout.write(`${pkg.version}\n`);
