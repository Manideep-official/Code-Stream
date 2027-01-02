'use strict';

const crypto = require('node:crypto');

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Extract client IP respecting X-Forwarded-For only when behind a trusted proxy.
 */
function getClientIp(req, trustProxy) {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.length > 0) {
      return xff.split(',')[0].trim();
    }
    const realIp = req.headers['x-real-ip'];
    if (typeof realIp === 'string' && realIp.length > 0) {
      return realIp.trim();
    }
  }
  return req.socket?.remoteAddress || 'unknown';
}

/**
 * Verify optional API key (X-API-Key header or Authorization: Bearer <key>).
 * Returns { ok, identity, error? }.
 */
function verifyApiKey(req, config) {
  if (!config.apiKeys || config.apiKeys.length === 0) {
    return { ok: true, identity: `ip:${getClientIp(req, config.trustProxy)}` };
  }

  let provided = req.headers['x-api-key'];
  if (!provided) {
    const authHeader = req.headers.authorization || '';
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      provided = authHeader.slice(7).trim();
    }
  }

  if (!provided || typeof provided !== 'string') {
    return { ok: false, error: 'Missing API key. Provide X-API-Key or Authorization: Bearer <key>.' };
  }

  for (const key of config.apiKeys) {
    if (safeEqual(provided, key)) {
      const keyHash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 12);
      return { ok: true, identity: `key:${keyHash}` };
    }
  }

  return { ok: false, error: 'Invalid API key.' };
}

/**
 * Verify optional HMAC-SHA256 signature over raw request body.
 * Header: X-Signature: sha256=<hex>
 */
function verifyHmac(req, rawBody, config) {
  if (!config.hmacSecret) return { ok: true };
  const sigHeader = req.headers['x-signature'];
  if (!sigHeader || typeof sigHeader !== 'string') {
    return { ok: false, error: 'Missing X-Signature HMAC header.' };
  }
  const provided = sigHeader.startsWith('sha256=') ? sigHeader.slice(7) : sigHeader;
  const expected = crypto
    .createHmac('sha256', config.hmacSecret)
    .update(rawBody)
    .digest('hex');
  if (!safeEqual(provided.toLowerCase(), expected)) {
    return { ok: false, error: 'Invalid HMAC signature.' };
  }
  return { ok: true };
}

/**
 * Compute CORS headers for React frontends and dev testing.
 */
function applyCorsHeaders(req, res, config) {
  const origin = req.headers.origin;
  const allowAll = config.corsOrigins.includes('*');

  if (allowAll) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && config.corsOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-API-Key, X-Signature, X-Request-Id, X-No-Cache'
  );
  res.setHeader(
    'Access-Control-Expose-Headers',
    'X-Request-Id, X-Cache, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After'
  );
  res.setHeader('Access-Control-Max-Age', '86400');
}

module.exports = { getClientIp, verifyApiKey, verifyHmac, applyCorsHeaders };
