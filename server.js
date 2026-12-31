/**
 * Stead — Minimal local preview & APK download HTTP server.
 * Zero external dependencies. Safe path containment + clean headers.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WEB_ROOT = path.resolve(__dirname, 'web');
const APK_PATH = path.resolve(__dirname, 'releases', 'Stead-Android16.apk');
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || (process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.apk': 'application/vnd.android.package-archive',
};

function setBaseHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendText(res, code, message, isHead = false) {
  setBaseHeaders(res);
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  if (isHead) res.end();
  else res.end(message);
}

function streamFile(res, filePath, contentType, extraHeaders = {}, isHead = false) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      sendText(res, 404, 'Not found', isHead);
      return;
    }
    setBaseHeaders(res);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Cache-Control': contentType.startsWith('text/html') ? 'no-cache' : 'public, max-age=300',
      ...extraHeaders,
    });
    if (isHead) {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) sendText(res, 500, 'Read error');
      else res.destroy();
    });
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    sendText(res, 405, 'Method not allowed');
    return;
  }
  const isHead = method === 'HEAD';

  let pathname;
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    sendText(res, 400, 'Bad request', isHead);
    return;
  }

  // Dedicated Android 16 APK download route
  if (pathname === '/download/Stead-Android16.apk') {
    fs.stat(APK_PATH, (err, stat) => {
      if (err || !stat.isFile()) {
        sendText(res, 404, 'Stead-Android16.apk has not been built yet.', isHead);
        return;
      }
      streamFile(
        res,
        APK_PATH,
        'application/vnd.android.package-archive',
        {
          'Content-Disposition': 'attachment; filename="Stead-Android16.apk"',
          'Cache-Control': 'no-cache',
        },
        isHead,
      );
    });
    return;
  }

  if (pathname.startsWith('/download/')) {
    sendText(res, 404, 'Not found', isHead);
    return;
  }

  // Health check
  if (pathname === '/healthz') {
    setBaseHeaders(res);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(isHead ? undefined : JSON.stringify({ status: 'ok', app: 'stead' }));
    return;
  }

  const relativeReq = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolved = path.resolve(WEB_ROOT, relativeReq);

  // Strict directory traversal guard
  if (resolved !== WEB_ROOT && !resolved.startsWith(WEB_ROOT + path.sep)) {
    sendText(res, 403, 'Forbidden', isHead);
    return;
  }

  fs.stat(resolved, (err, stat) => {
    if (!err && stat.isFile()) {
      const ext = path.extname(resolved).toLowerCase();
      streamFile(res, resolved, MIME_TYPES[ext] || 'application/octet-stream', {}, isHead);
      return;
    }

    // SPA fallback for extensionless paths
    if (!path.extname(relativeReq)) {
      streamFile(res, path.join(WEB_ROOT, 'index.html'), 'text/html; charset=utf-8', {}, isHead);
      return;
    }

    sendText(res, 404, 'Not found', isHead);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Stead server listening on http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
