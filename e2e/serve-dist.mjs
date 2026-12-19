import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { filePath, port as parsePort, relPath } from '../.github/scripts/validate.mjs';

const distDir = path.resolve(
  process.env['DIST_DIR']
    ? filePath(process.env['DIST_DIR'], 'DIST_DIR')
    : path.join(process.cwd(), 'dist/browser')
);
if (!fs.existsSync(distDir) || !fs.statSync(distDir).isDirectory()) {
  console.error(`Dist directory not found: ${distDir}`);
  process.exit(1);
}
const realDistDir = fs.realpathSync(distDir);
const indexFile = path.join(realDistDir, 'index.html');
if (!fs.existsSync(indexFile) || fs.lstatSync(indexFile).isSymbolicLink() || !fs.lstatSync(indexFile).isFile()) {
  console.error(`index.html not found in dist directory: ${realDistDir}`);
  process.exit(1);
}

const port = parsePort(String(process.env['PORT'] ?? '4200'), 'PORT');

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'application/javascript; charset=utf-8'],
  ['.mjs', 'application/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.woff2', 'font/woff2'],
]);

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  if (rawUrl.includes('\0') || rawUrl.length > 1024) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const queryIdx = rawUrl.indexOf('?');
  const rawPath = queryIdx === -1 ? rawUrl : rawUrl.slice(0, queryIdx);
  if (!rawPath.startsWith('/')) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  let cleanRel = 'index.html';
  if (rawPath !== '/') {
    try {
      cleanRel = relPath(rawPath.slice(1), 'request path', { maxLen: 256 });
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }
  }

  const candidate = path.resolve(realDistDir, cleanRel);
  const insideDist = candidate.startsWith(`${realDistDir}${path.sep}`);

  let targetFile = indexFile;
  if (insideDist && fs.existsSync(candidate)) {
    const lstat = fs.lstatSync(candidate);
    if (lstat.isFile() && !lstat.isSymbolicLink()) {
      const realCandidate = fs.realpathSync(candidate);
      if (realCandidate.startsWith(`${realDistDir}${path.sep}`)) {
        targetFile = realCandidate;
      }
    }
  }

  const ext = path.extname(targetFile);
  const contentType = mimeTypes.get(ext) || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(targetFile).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Serving ${realDistDir} on http://127.0.0.1:${port}`);
});
