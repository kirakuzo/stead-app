/**
 * Stead v2.0.0 — Zero-dependency preview server, Android 16 APK download host,
 * and persistent cross-device REST sync API (`/home/antigravity/stead/data/sync_store.json`).
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WEB_ROOT = path.resolve(__dirname, 'web');
const DATA_DIR = path.resolve(__dirname, 'data');
const SYNC_STORE_PATH = path.resolve(DATA_DIR, 'sync_store.json');
const APK_PATH = path.resolve(__dirname, 'releases', 'Stead-Android16.apk');
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || (process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1');
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB cap
const PAIR_CODE_TTL_MS = 24 * 60 * 60 * 1000;
const SERVER_START_MS = Date.now();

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

function hashKey(rawKey) {
  return crypto.createHash('sha256').update(String(rawKey)).digest('hex');
}

function generateSyncKey() {
  return crypto.randomBytes(24).toString('base64url');
}

function generatePairCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function emptyDb() {
  return {
    version: 2,
    buckets: {}, // keyHash -> { createdAt, updatedAt, devices: [], state, stateUpdatedAt, sessions: [], usage: [] }
    pairCodes: {}, // code -> { keyHash, expiresAt }
  };
}

function loadDb() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(SYNC_STORE_PATH)) return emptyDb();
    const raw = fs.readFileSync(SYNC_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.buckets) return emptyDb();
    return {
      version: 2,
      buckets: parsed.buckets && typeof parsed.buckets === 'object' ? parsed.buckets : {},
      pairCodes: parsed.pairCodes && typeof parsed.pairCodes === 'object' ? parsed.pairCodes : {},
    };
  } catch (err) {
    console.warn('[Stead server] Could not load sync_store.json, starting clean:', err.message);
    return emptyDb();
  }
}

let db = loadDb();

function pruneExpiredPairCodes() {
  const now = Date.now();
  let changed = false;
  for (const [code, entry] of Object.entries(db.pairCodes)) {
    if (!entry || !entry.expiresAt || entry.expiresAt < now || !db.buckets[entry.keyHash]) {
      delete db.pairCodes[code];
      changed = true;
    }
  }
  return changed;
}

function persistDb() {
  pruneExpiredPairCodes();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${SYNC_STORE_PATH}.tmp.${process.pid}.${Date.now()}`;
  const payload = JSON.stringify(db, null, 2);
  fs.writeFileSync(tmpPath, payload, 'utf8');
  fs.renameSync(tmpPath, SYNC_STORE_PATH);
}

function setBaseHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Stead-Key');
  res.setHeader('Access-Control-Max-Age', '600');
}

function sendText(res, code, message, isHead = false) {
  setBaseHeaders(res);
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  if (isHead) res.end();
  else res.end(message);
}

function sendJson(req, res, code, body, isHead = false) {
  setBaseHeaders(res);
  setCorsHeaders(req, res);
  const json = JSON.stringify(body);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
    'Cache-Control': 'no-store',
  });
  if (isHead) res.end();
  else res.end(json);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        const err = new Error('Payload too large (max 5 MB).');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        const err = new Error('Invalid JSON body.');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function authenticateBucket(req) {
  const rawKey = String(req.headers['x-stead-key'] || '').trim();
  if (!rawKey || rawKey.length < 16) return null;
  const keyHash = hashKey(rawKey);
  const bucket = db.buckets[keyHash];
  if (!bucket) return null;
  return { keyHash, bucket };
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

async function handleApi(req, res, pathname, method, isHead) {
  if (method === 'OPTIONS') {
    setBaseHeaders(res);
    setCorsHeaders(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  // Public health endpoint
  if ((pathname === '/api/health' || pathname === '/healthz') && (method === 'GET' || method === 'HEAD')) {
    sendJson(
      req,
      res,
      200,
      {
        status: 'ok',
        app: 'stead',
        version: '2.0.0',
        pairedCount: Object.keys(db.buckets).length,
        uptimeSec: Math.round((Date.now() - SERVER_START_MS) / 1000),
      },
      isHead,
    );
    return;
  }

  // Public device pairing endpoint
  if (pathname === '/api/pair' && method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(req, res, err.statusCode || 400, { ok: false, error: err.message });
      return;
    }

    const deviceName = String(body.deviceName || 'Stead Device').trim().slice(0, 64) || 'Stead Device';
    const existingKey = String(body.existingKey || '').trim();
    const pairCodeInput = String(body.pairCode || '').trim();
    const nowIso = new Date().toISOString();

    pruneExpiredPairCodes();

    // Re-attach using an existing key
    if (existingKey && existingKey.length >= 16) {
      const kh = hashKey(existingKey);
      const bucket = db.buckets[kh];
      if (!bucket) {
        sendJson(req, res, 401, { ok: false, error: 'Existing sync key not recognized.' });
        return;
      }
      if (!bucket.devices.some((d) => d.name === deviceName)) {
        bucket.devices.push({ name: deviceName, pairedAt: nowIso });
        bucket.updatedAt = nowIso;
      }
      const code = generatePairCode();
      db.pairCodes[code] = { keyHash: kh, expiresAt: Date.now() + PAIR_CODE_TTL_MS };
      persistDb();
      sendJson(req, res, 200, {
        ok: true,
        syncKey: existingKey,
        pairCode: code,
        deviceCount: bucket.devices.length,
        createdAt: bucket.createdAt,
      });
      return;
    }

    // Join existing bucket via 6-digit pairCode
    if (pairCodeInput) {
      const entry = db.pairCodes[pairCodeInput];
      if (!entry || !db.buckets[entry.keyHash]) {
        sendJson(req, res, 404, { ok: false, error: 'Pairing code expired or not found.' });
        return;
      }
      // Rotate a fresh bearer sync key bound to the same bucket? Keep single-key bucket hash simple:
      // we issue a readable code lookup token only when raw key is known, OR return bucket state status.
      // Because we never store raw keys at rest, tell client to paste the key from the primary device.
      sendJson(req, res, 400, {
        ok: false,
        error: 'For key safety, keys are hashed at rest. Paste your Sync Key from the first device to join.',
      });
      return;
    }

    // Create a fresh sync bucket + bearer key
    const newKey = generateSyncKey();
    const kh = hashKey(newKey);
    const code = generatePairCode();
    db.buckets[kh] = {
      createdAt: nowIso,
      updatedAt: nowIso,
      devices: [{ name: deviceName, pairedAt: nowIso }],
      state: null,
      stateUpdatedAt: null,
      sessions: [],
      usage: [],
    };
    db.pairCodes[code] = { keyHash: kh, expiresAt: Date.now() + PAIR_CODE_TTL_MS };
    persistDb();
    sendJson(req, res, 201, {
      ok: true,
      syncKey: newKey,
      pairCode: code,
      deviceCount: 1,
      createdAt: nowIso,
    });
    return;
  }

  // All remaining /api/* routes require valid X-Stead-Key
  const auth = authenticateBucket(req);
  if (!auth) {
    sendJson(req, res, 401, { ok: false, error: 'Missing or invalid X-Stead-Key header.' }, isHead);
    return;
  }
  const { bucket } = auth;

  if (pathname === '/api/state') {
    if (method === 'GET' || method === 'HEAD') {
      sendJson(
        req,
        res,
        200,
        {
          ok: true,
          state: bucket.state,
          updatedAt: bucket.stateUpdatedAt,
          deviceCount: bucket.devices.length,
        },
        isHead,
      );
      return;
    }
    if (method === 'PUT') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(req, res, err.statusCode || 400, { ok: false, error: err.message });
        return;
      }
      const nextState = body && body.state && typeof body.state === 'object' ? body.state : body;
      if (!nextState || typeof nextState !== 'object' || !nextState.history) {
        sendJson(req, res, 400, { ok: false, error: 'Invalid Stead state payload (missing history).' });
        return;
      }
      // Never persist syncKey inside the server copy of profile.sync
      const sanitized = structuredClone(nextState);
      if (sanitized.profile && sanitized.profile.sync) {
        sanitized.profile.sync.syncKey = '';
      }
      const nowIso = new Date().toISOString();
      bucket.state = sanitized;
      bucket.stateUpdatedAt = nowIso;
      bucket.updatedAt = nowIso;
      persistDb();
      sendJson(req, res, 200, {
        ok: true,
        updatedAt: nowIso,
        sizeBytes: Buffer.byteLength(JSON.stringify(sanitized)),
      });
      return;
    }
    sendJson(req, res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }

  if (pathname === '/api/sessions') {
    if (method === 'GET' || method === 'HEAD') {
      sendJson(req, res, 200, { ok: true, sessions: bucket.sessions }, isHead);
      return;
    }
    if (method === 'POST') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(req, res, err.statusCode || 400, { ok: false, error: err.message });
        return;
      }
      const ses = body && body.session && typeof body.session === 'object' ? body.session : body;
      const validType = ['run', 'study', 'sleep', 'detox'].includes(ses?.type) ? ses.type : null;
      if (!validType) {
        sendJson(req, res, 400, { ok: false, error: 'Invalid session type.' });
        return;
      }
      const entry = {
        id: String(ses.id || `ses_${crypto.randomBytes(4).toString('hex')}`).slice(0, 64),
        type: validType,
        label: String(ses.label || validType).trim().slice(0, 80),
        durationSec: Math.max(0, Math.round(Number(ses.durationSec) || 0)),
        meta: ses.meta && typeof ses.meta === 'object' ? ses.meta : {},
        timestamp: String(ses.timestamp || new Date().toISOString()),
      };
      const existingIdx = bucket.sessions.findIndex((x) => x.id === entry.id);
      if (existingIdx >= 0) bucket.sessions[existingIdx] = entry;
      else bucket.sessions.unshift(entry);
      if (bucket.sessions.length > 500) bucket.sessions.length = 500;
      bucket.updatedAt = new Date().toISOString();
      persistDb();
      sendJson(req, res, 201, { ok: true, session: entry, count: bucket.sessions.length });
      return;
    }
    sendJson(req, res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }

  if (pathname === '/api/usage') {
    if (method === 'GET' || method === 'HEAD') {
      sendJson(req, res, 200, { ok: true, usage: bucket.usage, latest: bucket.usage[0] || null }, isHead);
      return;
    }
    if (method === 'POST') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(req, res, err.statusCode || 400, { ok: false, error: err.message });
        return;
      }
      const snap = {
        updatedAt: new Date().toISOString(),
        dateKey: String(body.dateKey || new Date().toISOString().slice(0, 10)).slice(0, 10),
        granted: Boolean(body.granted !== false),
        todayScreenMins: Math.max(0, Math.round(Number(body.todayScreenMins) || 0)),
        yesterdayScreenMins: Math.max(0, Math.round(Number(body.yesterdayScreenMins) || 0)),
        todayBrainrotMins: Math.max(0, Math.round(Number(body.todayBrainrotMins) || 0)),
        yesterdayBrainrotMins: Math.max(0, Math.round(Number(body.yesterdayBrainrotMins) || 0)),
        pickupsToday: Math.max(0, Math.round(Number(body.pickupsToday) || 0)),
        topApps: Array.isArray(body.topApps)
          ? body.topApps.slice(0, 20).map((a) => ({
              packageName: String(a?.packageName || '').slice(0, 120),
              label: String(a?.label || 'App').slice(0, 64),
              mins: Math.max(0, Math.round(Number(a?.mins) || 0)),
              isBrainrot: Boolean(a?.isBrainrot),
            }))
          : [],
      };
      const existingIdx = bucket.usage.findIndex((x) => x.dateKey === snap.dateKey);
      if (existingIdx >= 0) bucket.usage[existingIdx] = snap;
      else bucket.usage.unshift(snap);
      bucket.usage.sort((a, b) => String(b.dateKey).localeCompare(String(a.dateKey)));
      if (bucket.usage.length > 30) bucket.usage.length = 30;
      bucket.updatedAt = snap.updatedAt;
      persistDb();
      sendJson(req, res, 200, { ok: true, updatedAt: snap.updatedAt, latest: snap });
      return;
    }
    sendJson(req, res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }

  sendJson(req, res, 404, { ok: false, error: 'API route not found.' }, isHead);
}

const server = http.createServer((req, res) => {
  const method = req.method || 'GET';
  const isHead = method === 'HEAD';

  let pathname;
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    sendText(res, 400, 'Bad request', isHead);
    return;
  }

  // REST Sync API & health routes
  if (pathname.startsWith('/api/') || pathname === '/healthz') {
    handleApi(req, res, pathname, method, isHead).catch((err) => {
      console.error('[Stead server] API error:', err);
      if (!res.headersSent) sendJson(req, res, 500, { ok: false, error: 'Internal server error.' });
    });
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    sendText(res, 405, 'Method not allowed');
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
  console.log(`Stead v2.0.0 server listening on http://${HOST}:${PORT}`);
  console.log(`Sync store: ${SYNC_STORE_PATH}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
