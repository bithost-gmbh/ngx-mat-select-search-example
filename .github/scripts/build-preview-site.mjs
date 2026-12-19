#!/usr/bin/env node
/**
 * Validates and installs the candidate ngx-mat-select-search .tgz into an
 * isolated VM (where `/master/` does not exist) and builds ONLY the candidate
 * example app bundle into `dist/browser/`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import {
  bool,
  buildStamp,
  digits,
  findTarball,
  gitRef,
  semver,
  subpath,
  writeOutputs,
} from './validate.mjs';
import { verifyTarball } from './verify-tarball-safe.mjs';

const tgz = findTarball(process.env['TGZ_DIR'] || '', 'TGZ_DIR');
const sub = subpath(process.env['INPUT_SUBPATH'] || 'prerelease', 'INPUT_SUBPATH');
const deployPages = bool(process.env['INPUT_DEPLOY_PAGES'] || 'true', 'INPUT_DEPLOY_PAGES');
const libRef = process.env['INPUT_LIB_REF'] ? gitRef(process.env['INPUT_LIB_REF'], 'INPUT_LIB_REF') : '';
const expectedVersion = process.env['INPUT_EXPECTED_VERSION']
  ? semver(process.env['INPUT_EXPECTED_VERSION'], 'INPUT_EXPECTED_VERSION', { allowBuild: false })
  : '';

const packVersion = verifyTarball(tgz, expectedVersion);
console.log(`Verified candidate tarball: ngx-mat-select-search@${packVersion} (${tgz})`);

execFileSync('npm', ['ci'], { stdio: 'inherit' });
execFileSync('npm', ['install', '--no-save', '--ignore-scripts', '--legacy-peer-deps', '--', tgz], {
  stdio: 'inherit',
});

const outputs = { subpath: sub, expected_version: packVersion };
if (deployPages === 'true') {
  execFileSync('npm', ['run', 'build', '--', `--base-href=/ngx-mat-select-search-example/${sub}/`], {
    stdio: 'inherit',
  });
  const runId = digits(process.env['GITHUB_RUN_ID'] || '', 'GITHUB_RUN_ID', { maxLen: 20, positive: true });
  const runAttempt = digits(process.env['GITHUB_RUN_ATTEMPT'] || '', 'GITHUB_RUN_ATTEMPT', {
    maxLen: 10,
    positive: true,
  });
  const stamp = buildStamp(`${runId}-${runAttempt}`, 'BUILD_STAMP');
  fs.writeFileSync(
    'dist/browser/build-info.json',
    `${JSON.stringify({ libRef, version: packVersion, subpath: sub, buildStamp: stamp })}\n`
  );
  outputs.build_stamp = stamp;
} else {
  execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
}

writeOutputs(outputs);
