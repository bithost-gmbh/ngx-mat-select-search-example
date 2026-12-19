#!/usr/bin/env node
/**
 * Assembles the atomic GitHub Pages directory (`pages-site/`) on a clean trusted
 * VM: builds `/master/` purely from `master` (never installing the candidate
 * tarball) and copies symlink-checked static files into `pages-site/<SUBPATH>/`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { assertNoSymlinks, filePath, subpath } from './validate.mjs';

const candidateDistDir = filePath(process.env['CANDIDATE_DIST_DIR'] || '', 'CANDIDATE_DIST_DIR');
const sub = subpath(process.env['SUBPATH'] || '', 'SUBPATH');
const outDir = filePath(process.env['OUT_DIR'] || 'pages-site', 'OUT_DIR');

const candidateIndex = path.join(candidateDistDir, 'index.html');
if (!fs.existsSync(candidateIndex) || !fs.lstatSync(candidateIndex).isFile()) {
  console.error(`::error::Expected regular index.html inside CANDIDATE_DIST_DIR (${candidateDistDir})`);
  process.exit(1);
}
assertNoSymlinks(candidateDistDir, 'CANDIDATE_DIST_DIR');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'master'), { recursive: true });
fs.mkdirSync(path.join(outDir, sub), { recursive: true });

execFileSync('npm', ['ci'], { stdio: 'inherit' });
execFileSync('npm', ['run', 'build', '--', '--base-href=/ngx-mat-select-search-example/master/'], {
  stdio: 'inherit',
});

fs.cpSync('dist/browser', path.join(outDir, 'master'), { recursive: true });
fs.cpSync(candidateDistDir, path.join(outDir, sub), { recursive: true });

const previewIndex = fs.readFileSync('.github/pages/preview-index.html', 'utf8');
fs.writeFileSync(path.join(outDir, 'index.html'), previewIndex.replaceAll('__SUBPATH__', sub));
