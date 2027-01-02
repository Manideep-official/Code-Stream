'use strict';

const zlib = require('node:zlib');

/**
 * Stream and parse request body with a strict byte limit.
 * Prevents oversized payloads from exhausting server memory.
 */
function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const contentLength = Number.parseInt(req.headers['content-length'] || '', 10);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      const err = new Error(`Request body exceeds limit of ${maxBytes} bytes.`);
      err.status = 413;
      err.code = 'PAYLOAD_TOO_LARGE';
      return reject(err);
    }

    const chunks = [];
    let total = 0;
    let done = false;

    req.on('data', (chunk) => {
      if (done) return;
      total += chunk.length;
      if (total > maxBytes) {
        done = true;
        req.pause();
        const err = new Error(`Request body exceeds limit of ${maxBytes} bytes.`);
        err.status = 413;
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (done) return;
      done = true;
      resolve(Buffer.concat(chunks, total));
    });

    req.on('error', (err) => {
      if (done) return;
      done = true;
      reject(err);
    });
  });
}

function parseJsonBody(rawBuf) {
  if (!rawBuf || rawBuf.length === 0) return {};
  try {
    const parsed = JSON.parse(rawBuf.toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      const err = new Error('JSON body must be an object.');
      err.status = 400;
      err.code = 'INVALID_JSON';
      throw err;
    }
    return parsed;
  } catch (e) {
    if (e.status) throw e;
    const err = new Error('Malformed JSON payload.');
    err.status = 400;
    err.code = 'INVALID_JSON';
    throw err;
  }
}

/**
 * Send JSON response with security headers and optional gzip compression (>1 KB).
 */
function sendJson(req, res, statusCode, payload, extraHeaders = {}) {
  const json = JSON.stringify(payload);
  const bodyBuf = Buffer.from(json, 'utf8');

  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', extraHeaders['Cache-Control'] || 'no-store');

  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v !== undefined && v !== null) res.setHeader(k, String(v));
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (bodyBuf.length > 1024 && acceptEncoding.includes('gzip')) {
    zlib.gzip(bodyBuf, { level: 4 }, (err, compressed) => {
      if (err) {
        res.setHeader('Content-Length', bodyBuf.length);
        res.end(bodyBuf);
        return;
      }
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', compressed.length);
      res.end(compressed);
    });
    return;
  }

  res.setHeader('Content-Length', bodyBuf.length);
  res.end(bodyBuf);
}

function sendError(req, res, statusCode, code, message, extra = {}) {
  const { headers = {}, ...rest } = extra;
  sendJson(
    req,
    res,
    statusCode,
    {
      ok: false,
      error: message,
      code,
      ...rest,
    },
    headers
  );
}

module.exports = { readBody, parseJsonBody, sendJson, sendError };
