#!/usr/bin/env node
/**
 * Positive and adversarial unit tests for `apply-sync-manifests.mjs`.
 *
 * Run with:
 *   node --test .github/scripts/apply-sync-manifests.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const APPLY_SCRIPT = path.join(SCRIPT_DIR, 'apply-sync-manifests.mjs');

const makeFixture = (tmpDir, name, { pkg, lock, symlinkPkg = false } = {}) => {
  const repoDir = path.join(tmpDir, `${name}-repo`);
  const manifestsDir = path.join(repoDir, 'manifests');
  fs.mkdirSync(manifestsDir, { recursive: true });
  fs.writeFileSync(path.join(repoDir, 'package.json'), '{"name":"old"}\n');
  fs.writeFileSync(path.join(repoDir, 'package-lock.json'), '{"lockfileVersion":3}\n');

  if (symlinkPkg) {
    fs.symlinkSync('/etc/passwd', path.join(manifestsDir, 'package.json'));
  } else if (pkg !== undefined) {
    fs.writeFileSync(path.join(manifestsDir, 'package.json'), JSON.stringify(pkg, null, 2));
  }
  if (lock !== undefined) {
    fs.writeFileSync(path.join(manifestsDir, 'package-lock.json'), JSON.stringify(lock, null, 2));
  }
  return { repoDir, manifestsDir };
};

test('apply-sync-manifests.mjs applies valid manifests and rejects tampered/symlink ones', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apply-sync-manifests-test-'));
  try {
    // 1. Valid manifests succeed, copy both files, and remove manifestsDir
    const valid = makeFixture(tmpDir, 'valid', {
      pkg: { name: 'example', dependencies: { 'ngx-mat-select-search': '^9.2.0' } },
      lock: {
        lockfileVersion: 3,
        packages: {
          '': { dependencies: { 'ngx-mat-select-search': '^9.2.0' } },
          'node_modules/ngx-mat-select-search': { version: '9.2.0' },
        },
      },
    });
    execFileSync('node', [APPLY_SCRIPT], {
      env: {
        ...process.env,
        TARGET_VERSION: '9.2.0',
        MANIFESTS_DIR: valid.manifestsDir,
        REPO_DIR: valid.repoDir,
      },
      stdio: 'pipe',
    });
    assert.equal(fs.existsSync(valid.manifestsDir), false);
    const appliedPkg = JSON.parse(fs.readFileSync(path.join(valid.repoDir, 'package.json'), 'utf8'));
    assert.equal(appliedPkg.dependencies['ngx-mat-select-search'], '^9.2.0');

    // 2. Symlink manifest is rejected
    const symlinkCase = makeFixture(tmpDir, 'symlink', {
      symlinkPkg: true,
      lock: { lockfileVersion: 3 },
    });
    assert.throws(() =>
      execFileSync('node', [APPLY_SCRIPT], {
        env: {
          ...process.env,
          TARGET_VERSION: '9.2.0',
          MANIFESTS_DIR: symlinkCase.manifestsDir,
          REPO_DIR: symlinkCase.repoDir,
        },
        stdio: 'pipe',
      })
    );

    // 3. Mismatched package.json version spec is rejected
    const mismatchPkg = makeFixture(tmpDir, 'mismatch-pkg', {
      pkg: { name: 'example', dependencies: { 'ngx-mat-select-search': '^9.9.9' } },
      lock: {
        lockfileVersion: 3,
        packages: {
          '': { dependencies: { 'ngx-mat-select-search': '^9.2.0' } },
          'node_modules/ngx-mat-select-search': { version: '9.2.0' },
        },
      },
    });
    assert.throws(() =>
      execFileSync('node', [APPLY_SCRIPT], {
        env: {
          ...process.env,
          TARGET_VERSION: '9.2.0',
          MANIFESTS_DIR: mismatchPkg.manifestsDir,
          REPO_DIR: mismatchPkg.repoDir,
        },
        stdio: 'pipe',
      })
    );

    // 4. Mismatched lockfile resolved version is rejected
    const mismatchLock = makeFixture(tmpDir, 'mismatch-lock', {
      pkg: { name: 'example', dependencies: { 'ngx-mat-select-search': '^9.2.0' } },
      lock: {
        lockfileVersion: 3,
        packages: {
          '': { dependencies: { 'ngx-mat-select-search': '^9.2.0' } },
          'node_modules/ngx-mat-select-search': { version: '9.2.1' },
        },
      },
    });
    assert.throws(() =>
      execFileSync('node', [APPLY_SCRIPT], {
        env: {
          ...process.env,
          TARGET_VERSION: '9.2.0',
          MANIFESTS_DIR: mismatchLock.manifestsDir,
          REPO_DIR: mismatchLock.repoDir,
        },
        stdio: 'pipe',
      })
    );

    // 5. Malformed TARGET_VERSION fails closed
    assert.throws(() =>
      execFileSync('node', [APPLY_SCRIPT], {
        env: {
          ...process.env,
          TARGET_VERSION: '9.2.0\nfoo=bar',
          MANIFESTS_DIR: mismatchLock.manifestsDir,
          REPO_DIR: mismatchLock.repoDir,
        },
        stdio: 'pipe',
      })
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
