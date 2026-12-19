#!/usr/bin/env node
/**
 * Validates and applies updated `package.json` and `package-lock.json` manifests
 * produced by `sync-package.yml`'s read-only `prepare-and-verify` job onto a
 * clean checkout before `open-pr` creates the update PR.
 *
 * Security:
 *   - Reconstructs all inputs (`TARGET_VERSION`, `MANIFESTS_DIR`, `REPO_DIR`) via
 *     copy-by-allowlist (`sanitize.mjs`).
 *   - Rejects symlinks and non-regular files in `MANIFESTS_DIR`.
 *   - Verifies both manifests are valid JSON, that `package.json` declares
 *     `dependencies["ngx-mat-select-search"] === "^<version>"`, and that
 *     `package-lock.json` declares the matching lockfile version and resolved
 *     `node_modules/ngx-mat-select-search` version.
 *   - Copies ONLY `package.json` and `package-lock.json` into `REPO_DIR` and
 *     removes `MANIFESTS_DIR` afterwards.
 *
 * Environment variables:
 *   TARGET_VERSION - Sanitized semver string from prepare-and-verify output
 *   MANIFESTS_DIR  - Directory containing downloaded manifests (default: "manifests")
 *   REPO_DIR       - Repository root directory (default: process.cwd())
 */
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeFilePath, sanitizeSemver } from './sanitize.mjs';

const version = sanitizeSemver(process.env['TARGET_VERSION'] || '', 'TARGET_VERSION', {
  allowBuild: false,
});
const manifestsDir = path.resolve(
  sanitizeFilePath(process.env['MANIFESTS_DIR'] || 'manifests', 'MANIFESTS_DIR')
);
const repoDir = path.resolve(
  sanitizeFilePath(process.env['REPO_DIR'] || process.cwd(), 'REPO_DIR')
);

if (!fs.existsSync(manifestsDir) || fs.lstatSync(manifestsDir).isSymbolicLink() || !fs.lstatSync(manifestsDir).isDirectory()) {
  console.error(`::error::Expected regular directory at MANIFESTS_DIR (${manifestsDir})`);
  process.exit(1);
}
if (!fs.existsSync(repoDir) || !fs.statSync(repoDir).isDirectory()) {
  console.error(`::error::Expected existing directory at REPO_DIR (${repoDir})`);
  process.exit(1);
}

const realManifestsDir = fs.realpathSync(manifestsDir);
const realRepoDir = fs.realpathSync(repoDir);
const expectedSpec = `^${version}`;

const readVerifiedRegularFile = (filename) => {
  const filePath = path.join(realManifestsDir, filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required manifest file: ${filename}`);
  }
  const lstat = fs.lstatSync(filePath);
  if (lstat.isSymbolicLink() || !lstat.isFile()) {
    throw new Error(`Refusing non-regular or symlink manifest file: ${filename}`);
  }
  const realFilePath = fs.realpathSync(filePath);
  if (!realFilePath.startsWith(`${realManifestsDir}${path.sep}`)) {
    throw new Error(`Manifest path escapes MANIFESTS_DIR: ${filename}`);
  }
  return fs.readFileSync(realFilePath, 'utf8');
};

const rawPkg = readVerifiedRegularFile('package.json');
const rawLock = readVerifiedRegularFile('package-lock.json');

const pkg = JSON.parse(rawPkg);
if (
  !pkg ||
  typeof pkg !== 'object' ||
  Array.isArray(pkg) ||
  !pkg.dependencies ||
  typeof pkg.dependencies !== 'object' ||
  pkg.dependencies['ngx-mat-select-search'] !== expectedSpec
) {
  console.error(
    `::error::manifests/package.json dependencies["ngx-mat-select-search"] does not match ${expectedSpec}`
  );
  process.exit(1);
}

const lock = JSON.parse(rawLock);
if (!lock || typeof lock !== 'object' || Array.isArray(lock) || typeof lock.lockfileVersion !== 'number') {
  console.error('::error::manifests/package-lock.json is not a valid npm lockfile');
  process.exit(1);
}
if (lock.packages && typeof lock.packages === 'object') {
  const rootPkg = lock.packages[''];
  if (!rootPkg || !rootPkg.dependencies || rootPkg.dependencies['ngx-mat-select-search'] !== expectedSpec) {
    console.error(
      `::error::manifests/package-lock.json root dependency does not match ${expectedSpec}`
    );
    process.exit(1);
  }
  const installedPkg = lock.packages['node_modules/ngx-mat-select-search'];
  if (!installedPkg || installedPkg.version !== version) {
    console.error(
      `::error::manifests/package-lock.json resolved ngx-mat-select-search version does not match ${version}`
    );
    process.exit(1);
  }
}

fs.writeFileSync(path.join(realRepoDir, 'package.json'), rawPkg);
fs.writeFileSync(path.join(realRepoDir, 'package-lock.json'), rawLock);
fs.rmSync(realManifestsDir, { recursive: true, force: true });

console.log(`Applied verified package.json and package-lock.json for ngx-mat-select-search@${version}`);
