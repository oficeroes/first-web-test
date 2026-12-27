import http from 'node:http';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clearEntries, getStorageInfo, getSummary, recordEntry } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY_BYTES = 16 * 1024;
const STARTED_AT = Date.now();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function maskIp(ip) {
  if (!ip || ip === 'unknown') return '未知';
  const cleaned = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (cleaned === '::1') return '::1 (本地)';
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.***`;
    }
  }
  if (cleaned.includes(':')) {
    const parts = cleaned.split(':').filter(Boolean);
    return `${parts.slice(0, 3).join(':')}:****`;
  }
  return '***';
}

function createVisitorTag(ip, userAgent) {
  const hash = crypto
    .createHash('sha256')
    .update(`${ip}|${userAgent || ''}`)
    .digest('hex');
  return `V-${hash.slice(0, 8).toUpperCase()}`;
}

function parseUserAgent(ua = '') {
  if (!ua) return { browser: '未知客户端', device: '未知' };
  const lower = ua.toLowerCase();

  let browser = '其他';
  if (lower.includes('edg/')) browser = 'Edge';
  else if (lower.includes('chrome/') && !lower.includes('edg/')) browser = 'Chrome';
  else if (lower.includes('firefox/')) browser = 'Firefox';
  else if (lower.includes('safari/') && !lower.includes('chrome/')) browser = 'Safari';
  else if (lower.includes('curl/')) browser = 'curl';
  else if (lower.includes('powershell') || lower.includes('windows powershell')) browser = 'PowerShell';
  else if (lower.includes('bot') || lower.includes('spider') || lower.includes('crawl')) browser = 'Bot';

  let os = '未知系统';
  if (lower.includes('iphone') || lower.includes('ipad')) os = 'iOS';
  else if (lower.includes('android')) os = 'Android';
  else if (lower.includes('windows')) os = 'Windows';
  else if (lower.includes('mac os x') || lower.includes('macintosh')) os = 'macOS';
  else if (lower.includes('linux')) os = 'Linux';

  const isMobile = /mobile|iphone|android/.test(lower);
  const device = `${os}${isMobile ? ' · 移动' : ''}`;
  return { browser, device };
}

function sanitizeText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeReferrer(ref) {
  if (typeof ref !== 'string' || !ref.trim()) return '直接访问';
  try {
    const u = new URL(ref);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return `${u.origin}${u.pathname}`.slice(0, 120);
    }
  } catch {
    return '直接访问';
  }
  return '直接访问';
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body too large'), { statusCode: 413 }));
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
        reject(Object.assign(new Error('Invalid JSON body'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function buildEntry(req, { type = 'visit', pagePath = '/', nickname = '', message = '' } = {}) {
  const ip = getClientIp(req);
  const userAgent = String(req.headers['user-agent'] || '');
  const { browser, device } = parseUserAgent(userAgent);
  const referrer = sanitizeReferrer(req.headers['referer']);

  return {
    id: crypto.randomUUID(),
    type,
    timestamp: new Date().toISOString(),
    path: sanitizeText(pagePath, 80) || '/',
    visitorTag: createVisitorTag(ip, userAgent),
    maskedIp: maskIp(ip),
    browser,
    device,
    referrer,
    nickname: sanitizeText(nickname, 32),
    message: sanitizeText(message, 200),
  };
}

async function serveStatic(req, res, pathname) {
  const requested = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.resolve(PUBLIC_DIR, `.${requested}`);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    const ext = path.extname(resolved).toLowerCase();
    const content = await readFile(resolved);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(content);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'EISDIR') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    throw err;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        status: 'ok',
        uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
        nodeVersion: process.version,
        storage: getStorageInfo(),
        timestamp: new Date().toISOString(),
      });
    }

    if (pathname === '/api/visits' && req.method === 'GET') {
      const summary = await getSummary();
      return sendJson(res, 200, summary);
    }

    if (pathname === '/api/visit' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const isNote = body.type === 'note';
      const nickname = sanitizeText(body.nickname, 32);
      const message = sanitizeText(body.message, 200);

      if (isNote && !message) {
        return sendJson(res, 400, { error: '请输入留言内容后再提交。' });
      }

      const entry = buildEntry(req, {
        type: isNote ? 'note' : 'manual',
        pagePath: typeof body.path === 'string' ? body.path : '/',
        nickname: isNote ? nickname || '匿名访客' : '',
        message: isNote ? message : '手动触发的测试访问',
      });
      const summary = await recordEntry(entry);
      return sendJson(res, 201, summary);
    }

    if (pathname === '/api/visits' && req.method === 'DELETE') {
      const summary = await clearEntries();
      return sendJson(res, 200, summary);
    }

    if (pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }

    // Record every real GET request to the landing page directly on the backend.
    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      const isPrefetch =
        req.headers['purpose'] === 'prefetch' || req.headers['sec-purpose'] === 'prefetch';
      if (!isPrefetch) {
        await recordEntry(buildEntry(req, { type: 'visit', pagePath: '/' }));
      }
      return await serveStatic(req, res, '/index.html');
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return await serveStatic(req, res, pathname);
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    if (err.statusCode) {
      return sendJson(res, err.statusCode, { error: err.message });
    }
    console.error('[server] Unexpected error:', err);
    return sendJson(res, 500, { error: 'Internal Server Error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
  console.log(`Storage: ${getStorageInfo().type}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
