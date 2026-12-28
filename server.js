import http from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, 'public');

const PARSED_PORT = Number.parseInt(process.env.PORT || '8080', 10);
const PORT = Number.isInteger(PARSED_PORT) && PARSED_PORT > 0 && PARSED_PORT <= 65535 ? PARSED_PORT : 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const STARTED_AT = Date.now();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.py': 'text/x-python; charset=utf-8',
};

const MEDIA_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.ico', '.woff2']);

let publicRealPathPromise = null;

function getPublicRealPath() {
  if (!publicRealPathPromise) {
    publicRealPathPromise = realpath(PUBLIC_DIR);
  }
  return publicRealPathPromise;
}

function sendJson(res, statusCode, payload, headOnly = false) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(headOnly ? undefined : body);
}

function sendText(res, statusCode, message, headOnly = false) {
  const body = Buffer.from(message, 'utf8');
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(headOnly ? undefined : body);
}

function isWithinBase(baseDir, candidatePath) {
  const rel = path.relative(baseDir, candidatePath);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function getCacheControl(ext) {
  if (ext === '.html') return 'no-store';
  if (MEDIA_EXTENSIONS.has(ext)) return 'public, max-age=3600';
  return 'no-cache';
}

async function serveStatic(res, rawPathname, headOnly) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPathname);
  } catch {
    sendText(res, 400, 'Bad Request', headOnly);
    return;
  }

  if (decodedPath.includes('\0') || decodedPath.includes('\\')) {
    sendText(res, 403, 'Forbidden', headOnly);
    return;
  }

  const rawSegments = decodedPath.split('/');
  if (rawSegments.includes('..')) {
    sendText(res, 403, 'Forbidden', headOnly);
    return;
  }

  const normalizedPosix = path.posix.normalize(decodedPath === '/' ? '/index.html' : decodedPath);
  if (normalizedPosix.split('/').includes('..')) {
    sendText(res, 403, 'Forbidden', headOnly);
    return;
  }

  const relativePath = normalizedPosix.replace(/^\/+/, '');
  if (!relativePath || relativePath.split('/').some((segment) => segment.startsWith('.'))) {
    sendText(res, 403, 'Forbidden', headOnly);
    return;
  }

  const candidatePath = path.resolve(PUBLIC_DIR, relativePath);
  if (!isWithinBase(PUBLIC_DIR, candidatePath)) {
    sendText(res, 403, 'Forbidden', headOnly);
    return;
  }

  try {
    const [publicReal, targetReal] = await Promise.all([getPublicRealPath(), realpath(candidatePath)]);
    if (!isWithinBase(publicReal, targetReal)) {
      sendText(res, 403, 'Forbidden', headOnly);
      return;
    }

    const fileStat = await stat(targetReal);
    if (!fileStat.isFile()) {
      sendText(res, 404, 'Not Found', headOnly);
      return;
    }

    const ext = path.extname(targetReal).toLowerCase();
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': fileStat.size,
      'Cache-Control': getCacheControl(ext),
      'X-Content-Type-Options': 'nosniff',
    };

    if (headOnly) {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    const content = await readFile(targetReal);
    res.writeHead(200, { ...headers, 'Content-Length': content.length });
    res.end(content);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR' || err.code === 'EISDIR') {
      if (normalizedPosix === '/favicon.ico') {
        res.writeHead(204, { 'Cache-Control': 'public, max-age=3600' });
        res.end();
        return;
      }
      sendText(res, 404, 'Not Found', headOnly);
      return;
    }
    throw err;
  }
}

const server = http.createServer(async (req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  const headOnly = method === 'HEAD';

  let pathname = '/';
  try {
    const rawUrl = req.url || '/';
    const parsedUrl = new URL(rawUrl.startsWith('/') ? `http://localhost${rawUrl}` : rawUrl, 'http://localhost');
    pathname = parsedUrl.pathname;
  } catch {
    sendText(res, 400, 'Bad Request', headOnly);
    return;
  }

  try {
    if (pathname === '/api/health' && (method === 'GET' || headOnly)) {
      sendJson(
        res,
        200,
        {
          ok: true,
          status: 'ok',
          uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
          nodeVersion: process.version,
          environment: process.env.K_SERVICE ? 'cloud-run' : 'local',
          timestamp: new Date().toISOString(),
        },
        headOnly
      );
      return;
    }

    if (method === 'GET' || headOnly) {
      await serveStatic(res, pathname, headOnly);
      return;
    }

    sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    console.error('[server] Unexpected error:', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Internal Server Error' });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
