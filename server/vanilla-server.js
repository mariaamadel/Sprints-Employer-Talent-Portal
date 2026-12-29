// Sprint 4 requirement: a native Node web server first, extended by Express in
// app.js. This one uses only http, fs and path, serves the built client and
// answers a health check, so the two layers can be compared directly.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { config } = require('./config/env');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function resolveStaticPath(urlPath) {
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  const candidate = path.join(config.clientDist, safePath === '/' ? 'index.html' : safePath);
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  const fallback = path.join(config.clientDist, 'index.html');
  return fs.existsSync(fallback) ? fallback : null;
}

function createVanillaServer() {
  return http.createServer((req, res) => {
    const startedAt = process.hrtime.bigint();
    const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);

    const finish = (status, contentType, body) => {
      res.writeHead(status, { 'content-type': contentType });
      res.end(body);
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      console.log(
        `${new Date().toISOString()} ${req.method} ${url.pathname} ${status} ${durationMs.toFixed(2)}ms vanilla`
      );
    };

    if (url.pathname === '/native/health') {
      return finish(200, 'application/json; charset=utf-8', JSON.stringify({ status: 'ok', server: 'native http' }));
    }

    const filePath = resolveStaticPath(url.pathname);
    if (!filePath) {
      return finish(404, 'text/plain; charset=utf-8', 'Client build not found');
    }

    const extension = path.extname(filePath);
    const stream = fs.createReadStream(filePath);
    res.writeHead(200, { 'content-type': MIME_TYPES[extension] || 'application/octet-stream' });
    stream.pipe(res);
    return undefined;
  });
}

if (require.main === module) {
  const port = Number(process.env.VANILLA_PORT || 4001);
  createVanillaServer().listen(port, () => {
    console.log(`Native http server listening on http://127.0.0.1:${port}`);
  });
}

module.exports = { createVanillaServer };
