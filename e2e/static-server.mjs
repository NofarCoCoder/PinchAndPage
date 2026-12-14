// Serves an exported web build the way Netlify does for a single-page app:
// real files as they are, every other address gets index.html (see public/_redirects).
// It also sends the headers in <folder>/_headers for "/*", like Netlify, so the
// tests run under the real Content Security Policy. SUPABASE_HOST (for the tests:
// localhost:54329) replaces the live Supabase address in those headers.
// Usage: node e2e/static-server.mjs <folder> <port>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? 'dist-e2e');
const port = Number(process.argv[3] ?? 8090);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

function readHeaders() {
  const file = path.join(root, '_headers');
  if (!fs.existsSync(file)) return {};
  const headers = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const match = line.match(/^\s+([A-Za-z-]+):\s*(.+)$/);
    if (match) headers[match[1]] = match[2].trim();
  }
  const host = process.env.SUPABASE_HOST;
  if (host) {
    for (const key of Object.keys(headers)) {
      headers[key] = headers[key]
        .replace(/https:\/\/[a-z0-9]+\.supabase\.co/g, `http://${host}`)
        .replace(/wss:\/\/[a-z0-9]+\.supabase\.co/g, `ws://${host}`)
        .replace('; upgrade-insecure-requests', '');
    }
    delete headers['Strict-Transport-Security'];
  }
  return headers;
}
const extraHeaders = readHeaders();

http
  .createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, urlPath);
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      const asIndex = path.join(file, 'index.html');
      file = fs.existsSync(asIndex) ? asIndex : path.join(root, 'index.html');
    }
    res.writeHead(200, { ...extraHeaders, 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, () => console.log(`serving ${root} on http://localhost:${port}`));
