#!/usr/bin/env node
// Zero-dependency static server for the local preview.
// Usage: node tools/preview/serve.js [port]   → http://127.0.0.1:<port>/ (default 4173)
// Serves the package root read-only. Also used by capture.js (start(port) → Promise<server>).
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
function handler(req, res) {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end('Bad request'); }
  if (p === '/') { res.writeHead(302, { Location: '/tools/preview/index.html' }); return res.end(); }
  const file = path.resolve(ROOT, '.' + p);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found: ' + p); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}
function start(port) {
  return new Promise((resolve, reject) => {
    const s = http.createServer(handler);
    s.on('error', reject);
    s.listen(port, '127.0.0.1', () => resolve(s));
  });
}
module.exports = { start, ROOT };
if (require.main === module) {
  const port = parseInt(process.argv[2] || process.env.PORT || '4173', 10);
  start(port).then(() => console.log('MotionStudio AI local preview: http://127.0.0.1:' + port + '/'));
}
