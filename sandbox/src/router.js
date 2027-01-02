'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const { resolveLanguage, serializeLanguage, listLanguages } = require('./languages');
const { verifyApiKey, verifyHmac, applyCorsHeaders } = require('./auth');
const { readBody, parseJsonBody, sendJson, sendError } = require('./httpHelpers');
const { sanitizeRelativeFilename } = require('./executor');
const { LRUCache } = require('./cache');

const TEST_HTML_PATH = path.resolve(__dirname, '..', 'test.html');

function createRouter({ config, executor, queue, rateLimiter, logger }) {
  // TTL-bounded store for async job submissions (`async: true`)
  const asyncJobs = new LRUCache({
    maxEntries: config.maxAsyncJobs,
    ttlMs: config.asyncJobTtlMs,
  });

  // Cached gzipped test.html buffer (loaded lazily, tiny ~20 KB)
  let cachedHtml = null;
  let cachedHtmlGzip = null;
  let cachedHtmlMtime = 0;

  let requestsTotal = 0;
  let authFailures = 0;
  const startedAt = Date.now();

  function loadTestHtml() {
    const st = fs.statSync(TEST_HTML_PATH);
    if (!cachedHtml || st.mtimeMs !== cachedHtmlMtime) {
      cachedHtml = fs.readFileSync(TEST_HTML_PATH);
      cachedHtmlGzip = zlib.gzipSync(cachedHtml, { level: 6 });
      cachedHtmlMtime = st.mtimeMs;
    }
    return { raw: cachedHtml, gzip: cachedHtmlGzip };
  }

  function validateExecutionPayload(body, forcedLang) {
    const langInput = forcedLang || body.language || body.lang;
    if (!langInput || typeof langInput !== 'string') {
      const err = new Error('Missing required field: "language".');
      err.status = 400;
      err.code = 'MISSING_LANGUAGE';
      throw err;
    }

    const resolved = resolveLanguage(langInput);
    if (!resolved) {
      const err = new Error(`Unsupported language: "${langInput}". See GET /api/v1/languages.`);
      err.status = 404;
      err.code = 'UNSUPPORTED_LANGUAGE';
      throw err;
    }
    if (!resolved.state.available) {
      const err = new Error(
        `Language "${resolved.def.id}" (${resolved.def.name}) is recognized, but its compiler/runtime is not installed on this server.`
      );
      err.status = 503;
      err.code = 'RUNTIME_UNAVAILABLE';
      throw err;
    }

    const code = typeof body.code === 'string' ? body.code : typeof body.source === 'string' ? body.source : null;
    if (code === null || code.length === 0) {
      const err = new Error('Missing required non-empty string field: "code".');
      err.status = 400;
      err.code = 'MISSING_CODE';
      throw err;
    }
    if (Buffer.byteLength(code, 'utf8') > config.maxSourceBytes) {
      const err = new Error(`Source code exceeds maximum size of ${config.maxSourceBytes} bytes.`);
      err.status = 413;
      err.code = 'CODE_TOO_LARGE';
      throw err;
    }

    const stdin = body.stdin === undefined || body.stdin === null ? '' : String(body.stdin);
    if (Buffer.byteLength(stdin, 'utf8') > config.maxStdinBytes) {
      const err = new Error(`stdin exceeds maximum size of ${config.maxStdinBytes} bytes.`);
      err.status = 413;
      err.code = 'STDIN_TOO_LARGE';
      throw err;
    }

    // Optional multi-file bundle
    const files = [];
    if (body.files !== undefined) {
      if (!Array.isArray(body.files)) {
        const err = new Error('"files" must be an array of { name, content }.');
        err.status = 400;
        err.code = 'INVALID_FILES';
        throw err;
      }
      if (body.files.length > config.maxFiles) {
        const err = new Error(`Too many files (max ${config.maxFiles}).`);
        err.status = 400;
        err.code = 'TOO_MANY_FILES';
        throw err;
      }
      let extraBytes = 0;
      for (const f of body.files) {
        const safeName = sanitizeRelativeFilename(f?.name);
        if (!safeName) {
          const err = new Error(`Invalid filename in "files": "${f?.name}".`);
          err.status = 400;
          err.code = 'INVALID_FILENAME';
          throw err;
        }
        const content = String(f?.content ?? '');
        extraBytes += Buffer.byteLength(content, 'utf8');
        if (extraBytes > config.maxSourceBytes) {
          const err = new Error(`Total file size exceeds ${config.maxSourceBytes} bytes.`);
          err.status = 413;
          err.code = 'FILES_TOO_LARGE';
          throw err;
        }
        files.push({ name: safeName, content });
      }
    }

    // Optional CLI args (safe strings only)
    const args = [];
    if (Array.isArray(body.args)) {
      for (const a of body.args.slice(0, 16)) {
        if (typeof a === 'string' && a.length <= 256) args.push(a);
      }
    }

    // Optional test cases for instant classroom auto-grading
    let testCases = null;
    if (body.test_cases !== undefined) {
      if (!Array.isArray(body.test_cases)) {
        const err = new Error('"test_cases" must be an array of { input, expected_output, hidden? }.');
        err.status = 400;
        err.code = 'INVALID_TEST_CASES';
        throw err;
      }
      if (body.test_cases.length > config.maxTestCases) {
        const err = new Error(`Too many test cases (max ${config.maxTestCases}).`);
        err.status = 400;
        err.code = 'TOO_MANY_TEST_CASES';
        throw err;
      }
      testCases = body.test_cases.map((tc) => ({
        input: String(tc?.input ?? ''),
        expected_output: String(tc?.expected_output ?? ''),
        hidden: Boolean(tc?.hidden),
      }));
    }

    const matchMode = ['trimmed', 'exact', 'ignore_whitespace'].includes(body.match_mode)
      ? body.match_mode
      : 'trimmed';

    const requestedTimeout = Number(body.timeout_ms);
    const timeoutMs = Number.isFinite(requestedTimeout) && requestedTimeout > 0
      ? Math.max(100, Math.min(Math.round(requestedTimeout), config.maxTimeoutMs))
      : config.defaultTimeoutMs;

    const requestedMem = Number(body.memory_mb);
    const memoryMb = Number.isFinite(requestedMem) && requestedMem > 0
      ? Math.max(32, Math.min(Math.round(requestedMem), config.maxMemoryMb))
      : config.defaultMemoryMb;

    return {
      langDef: resolved.def,
      langState: resolved.state,
      code,
      stdin,
      files,
      args,
      flags: body.flags,
      testCases,
      matchMode,
      timeoutMs,
      memoryMb,
      noCache: Boolean(body.no_cache),
      async: Boolean(body.async),
    };
  }

  function buildPrometheusMetrics() {
    const q = queue.stats();
    const ex = executor.getStats();
    const mem = process.memoryUsage();
    const rl = rateLimiter.stats();
    const lines = [
      '# HELP compilebox_requests_total Total HTTP requests received.',
      '# TYPE compilebox_requests_total counter',
      `compilebox_requests_total ${requestsTotal}`,
      '# HELP compilebox_executions_total Total uncached sandbox executions.',
      '# TYPE compilebox_executions_total counter',
      `compilebox_executions_total ${ex.executions_total}`,
      '# HELP compilebox_compilations_total Total compilations performed.',
      '# TYPE compilebox_compilations_total counter',
      `compilebox_compilations_total ${ex.compilations_total}`,
      '# HELP compilebox_compile_cache_hits_total Compiled artifact cache hits.',
      '# TYPE compilebox_compile_cache_hits_total counter',
      `compilebox_compile_cache_hits_total ${ex.compile_cache_hits}`,
      '# HELP compilebox_timeouts_total Executions terminated due to timeout.',
      '# TYPE compilebox_timeouts_total counter',
      `compilebox_timeouts_total ${ex.timeouts_total}`,
      '# HELP compilebox_active_workers Currently running sandbox executions.',
      '# TYPE compilebox_active_workers gauge',
      `compilebox_active_workers ${q.active}`,
      '# HELP compilebox_queued_jobs Requests currently waiting in execution queue.',
      '# TYPE compilebox_queued_jobs gauge',
      `compilebox_queued_jobs ${q.queued}`,
      '# HELP compilebox_queue_rejected_total Requests rejected because queue was full.',
      '# TYPE compilebox_queue_rejected_total counter',
      `compilebox_queue_rejected_total ${q.rejected}`,
      '# HELP compilebox_result_cache_hits_total Result cache hits.',
      '# TYPE compilebox_result_cache_hits_total counter',
      `compilebox_result_cache_hits_total ${ex.result_cache.hits}`,
      '# HELP compilebox_result_cache_misses_total Result cache misses.',
      '# TYPE compilebox_result_cache_misses_total counter',
      `compilebox_result_cache_misses_total ${ex.result_cache.misses}`,
      '# HELP compilebox_single_flight_coalesced_total Concurrent identical requests coalesced.',
      '# TYPE compilebox_single_flight_coalesced_total counter',
      `compilebox_single_flight_coalesced_total ${ex.single_flight.coalesced_total}`,
      '# HELP compilebox_rate_limited_total Requests blocked by rate limiter.',
      '# TYPE compilebox_rate_limited_total counter',
      `compilebox_rate_limited_total ${rl.blocked_total}`,
      '# HELP compilebox_memory_rss_bytes Resident memory size in bytes.',
      '# TYPE compilebox_memory_rss_bytes gauge',
      `compilebox_memory_rss_bytes ${mem.rss}`,
      '# HELP compilebox_uptime_seconds Process uptime in seconds.',
      '# TYPE compilebox_uptime_seconds gauge',
      `compilebox_uptime_seconds ${Math.round((Date.now() - startedAt) / 1000)}`,
    ];
    return lines.join('\n') + '\n';
  }

  async function handleRequest(req, res) {
    requestsTotal++;
    const reqId =
      (typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id'].slice(0, 64)) ||
      crypto.randomBytes(6).toString('hex');
    res.setHeader('X-Request-Id', reqId);

    applyCorsHeaders(req, res, config);

    // Handle CORS preflight immediately
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    let pathname = parsedUrl.pathname;
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }

    try {
      // ------------------------------------------------------------------
      // GET / — Pure JSON API index (no GUI)
      // ------------------------------------------------------------------
      if (req.method === 'GET' && pathname === '/') {
        const all = listLanguages();
        const availableCount = all.filter((l) => l.available).length;
        return sendJson(req, res, 200, {
          name: 'CompileBox Sandbox API',
          version: config.version,
          status: 'ok',
          backend: executor.backend,
          languages_total: all.length,
          languages_available: availableCount,
          endpoints: {
            health: 'GET /api/v1/health',
            metrics: 'GET /api/v1/metrics',
            languages: 'GET /api/v1/languages',
            language_detail: 'GET /api/v1/languages/:language',
            execute: 'POST /api/v1/execute',
            run_by_language: 'POST /api/v1/run/:language',
            batch: 'POST /api/v1/batch',
            job_status: 'GET /api/v1/jobs/:jobId',
            ...(config.enableTestPage ? { test_page: 'GET /test' } : {}),
          },
        });
      }

      // ------------------------------------------------------------------
      // GET /test or /test.html — Single lightweight test page
      // ------------------------------------------------------------------
      if (
        config.enableTestPage &&
        req.method === 'GET' &&
        (pathname === '/test' || pathname === '/test.html')
      ) {
        try {
          const { raw, gzip } = loadTestHtml();
          const acceptEncoding = String(req.headers['accept-encoding'] || '');
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=60');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          if (acceptEncoding.includes('gzip')) {
            res.setHeader('Content-Encoding', 'gzip');
            res.setHeader('Vary', 'Accept-Encoding');
            res.setHeader('Content-Length', gzip.length);
            res.end(gzip);
          } else {
            res.setHeader('Content-Length', raw.length);
            res.end(raw);
          }
          return;
        } catch {
          return sendError(req, res, 404, 'TEST_PAGE_MISSING', 'test.html not found.');
        }
      }

      // ------------------------------------------------------------------
      // GET /api/v1/health (unauthenticated for load balancers / k8s)
      // ------------------------------------------------------------------
      if (req.method === 'GET' && (pathname === '/api/v1/health' || pathname === '/health')) {
        const mem = process.memoryUsage();
        return sendJson(req, res, 200, {
          ok: true,
          status: queue.draining ? 'draining' : 'healthy',
          uptime_sec: Math.round((Date.now() - startedAt) / 1000),
          backend: executor.backend,
          security_level: executor.securityLevel,
          auth_enabled: config.apiKeys.length > 0,
          queue: queue.stats(),
          executor: executor.getStats(),
          rate_limiter: rateLimiter.stats(),
          memory_mb: {
            rss: Math.round(mem.rss / 1024 / 1024),
            heap_used: Math.round(mem.heapUsed / 1024 / 1024),
          },
          requests_total: requestsTotal,
          auth_failures: authFailures,
        });
      }

      // ------------------------------------------------------------------
      // GET /api/v1/metrics (Prometheus text or JSON)
      // ------------------------------------------------------------------
      if (req.method === 'GET' && pathname === '/api/v1/metrics') {
        if (parsedUrl.searchParams.get('format') === 'json') {
          return sendJson(req, res, 200, {
            ok: true,
            requests_total: requestsTotal,
            queue: queue.stats(),
            executor: executor.getStats(),
            rate_limiter: rateLimiter.stats(),
          });
        }
        const text = buildPrometheusMetrics();
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
        res.setHeader('Content-Length', Buffer.byteLength(text));
        res.end(text);
        return;
      }

      // ------------------------------------------------------------------
      // GET /api/v1/languages
      // ------------------------------------------------------------------
      if (req.method === 'GET' && pathname === '/api/v1/languages') {
        const availParam = parsedUrl.searchParams.get('available');
        const filters = {
          available: availParam === 'true' ? true : availParam === 'false' ? false : undefined,
          category: parsedUrl.searchParams.get('category') || undefined,
          search: parsedUrl.searchParams.get('search') || undefined,
        };
        const items = listLanguages(filters);
        return sendJson(req, res, 200, {
          ok: true,
          count: items.length,
          available_count: items.filter((l) => l.available).length,
          languages: items,
        }, { 'Cache-Control': 'public, max-age=30' });
      }

      // ------------------------------------------------------------------
      // GET /api/v1/languages/:lang
      // ------------------------------------------------------------------
      if (req.method === 'GET' && pathname.startsWith('/api/v1/languages/')) {
        const langKey = pathname.slice('/api/v1/languages/'.length);
        const resolved = resolveLanguage(langKey);
        if (!resolved) {
          return sendError(req, res, 404, 'UNSUPPORTED_LANGUAGE', `Unknown language "${langKey}".`);
        }
        return sendJson(req, res, 200, {
          ok: true,
          language: serializeLanguage(resolved.def),
          limits: {
            default_timeout_ms: config.defaultTimeoutMs,
            max_timeout_ms: config.maxTimeoutMs,
            compile_timeout_ms: config.compileTimeoutMs,
            default_memory_mb: config.defaultMemoryMb,
            max_memory_mb: config.maxMemoryMb,
            max_source_bytes: config.maxSourceBytes,
            max_output_bytes: config.maxOutputBytes,
          },
        });
      }

      // ------------------------------------------------------------------
      // Protected routes below (optional API key + rate limit)
      // ------------------------------------------------------------------
      const isRunRoute =
        pathname === '/api/v1/execute' ||
        pathname === '/api/v1/batch' ||
        pathname.startsWith('/api/v1/run/') ||
        pathname.startsWith('/api/v1/jobs/');

      let authIdentity = null;
      if (isRunRoute) {
        const auth = verifyApiKey(req, config);
        if (!auth.ok) {
          authFailures++;
          return sendError(req, res, 401, 'UNAUTHORIZED', auth.error);
        }
        authIdentity = auth.identity;
        // For GET routes (no body HMAC), enforce rate limit immediately
        if (req.method === 'GET') {
          const rl = rateLimiter.check(authIdentity);
          res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
          res.setHeader('X-RateLimit-Reset', String(rl.resetSec));
          if (!rl.allowed) {
            return sendError(
              req,
              res,
              429,
              'RATE_LIMITED',
              `Rate limit exceeded. Retry in ${rl.resetSec}s.`,
              { headers: { 'Retry-After': rl.resetSec } }
            );
          }
        }
      }

      // ------------------------------------------------------------------
      // GET /api/v1/jobs/:id — Poll async execution job
      // ------------------------------------------------------------------
      if (req.method === 'GET' && pathname.startsWith('/api/v1/jobs/')) {
        const jobId = pathname.slice('/api/v1/jobs/'.length);
        const job = asyncJobs.get(jobId);
        if (!job) {
          return sendError(req, res, 404, 'JOB_NOT_FOUND', `Job "${jobId}" not found or expired.`);
        }
        return sendJson(req, res, job.status === 'pending' ? 202 : 200, job);
      }

      // ------------------------------------------------------------------
      // POST /api/v1/execute OR POST /api/v1/run/:language
      // ------------------------------------------------------------------
      if (req.method === 'POST' && (pathname === '/api/v1/execute' || pathname.startsWith('/api/v1/run/'))) {
        const forcedLang = pathname.startsWith('/api/v1/run/')
          ? pathname.slice('/api/v1/run/'.length)
          : null;

        const rawBuf = await readBody(req, config.maxBodyBytes);
        const sig = verifyHmac(req, rawBuf, config);
        if (!sig.ok) {
          authFailures++;
          return sendError(req, res, 401, 'INVALID_SIGNATURE', sig.error);
        }

        const rl = rateLimiter.check(authIdentity);
        res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
        res.setHeader('X-RateLimit-Reset', String(rl.resetSec));
        if (!rl.allowed) {
          return sendError(
            req,
            res,
            429,
            'RATE_LIMITED',
            `Rate limit exceeded. Retry in ${rl.resetSec}s.`,
            { headers: { 'Retry-After': rl.resetSec } }
          );
        }

        const body = parseJsonBody(rawBuf);
        const spec = validateExecutionPayload(body, forcedLang);
        if (req.headers['x-no-cache'] === 'true' || req.headers['x-no-cache'] === '1') {
          spec.noCache = true;
        }

        // Optional async mode: immediately return 202 + job_id
        if (spec.async) {
          const jobId = crypto.randomBytes(12).toString('hex');
          asyncJobs.set(jobId, { ok: true, job_id: jobId, status: 'pending', created_at: Date.now() });
          executor
            .executeRequest(spec, queue)
            .then((result) => {
              asyncJobs.set(jobId, { job_id: jobId, status: 'done', finished_at: Date.now(), result });
            })
            .catch((err) => {
              asyncJobs.set(jobId, {
                job_id: jobId,
                status: 'error',
                finished_at: Date.now(),
                error: err.message,
                code: err.code || 'EXECUTION_ERROR',
              });
            });
          return sendJson(req, res, 202, {
            ok: true,
            job_id: jobId,
            status: 'pending',
            poll_url: `/api/v1/jobs/${jobId}`,
          });
        }

        const result = await executor.executeRequest(spec, queue);
        const cacheHeader = result.cached ? 'HIT' : result.coalesced ? 'COALESCED' : 'MISS';
        return sendJson(
          req,
          res,
          200,
          { request_id: reqId, ...result },
          { 'X-Cache': cacheHeader }
        );
      }

      // ------------------------------------------------------------------
      // POST /api/v1/batch — Execute up to 20 submissions in one round-trip
      // ------------------------------------------------------------------
      if (req.method === 'POST' && pathname === '/api/v1/batch') {
        const rawBuf = await readBody(req, config.maxBodyBytes * 2);
        const sig = verifyHmac(req, rawBuf, config);
        if (!sig.ok) {
          authFailures++;
          return sendError(req, res, 401, 'INVALID_SIGNATURE', sig.error);
        }

        const rl = rateLimiter.check(authIdentity);
        res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
        res.setHeader('X-RateLimit-Reset', String(rl.resetSec));
        if (!rl.allowed) {
          return sendError(
            req,
            res,
            429,
            'RATE_LIMITED',
            `Rate limit exceeded. Retry in ${rl.resetSec}s.`,
            { headers: { 'Retry-After': rl.resetSec } }
          );
        }

        const body = parseJsonBody(rawBuf);
        if (!Array.isArray(body.submissions) || body.submissions.length === 0) {
          return sendError(req, res, 400, 'INVALID_BATCH', '"submissions" must be a non-empty array.');
        }
        if (body.submissions.length > 20) {
          return sendError(req, res, 400, 'BATCH_TOO_LARGE', 'Maximum 20 submissions per batch request.');
        }

        const results = await Promise.all(
          body.submissions.map(async (item, idx) => {
            try {
              const spec = validateExecutionPayload(item || {}, null);
              const resItem = await executor.executeRequest(spec, queue);
              return { index: idx, ...resItem };
            } catch (err) {
              return {
                index: idx,
                ok: false,
                status: 'validation_error',
                code: err.code || 'INVALID_ITEM',
                error: err.message,
              };
            }
          })
        );

        return sendJson(req, res, 200, {
          ok: true,
          request_id: reqId,
          count: results.length,
          results,
        });
      }

      return sendError(req, res, 404, 'NOT_FOUND', `Route not found: ${req.method} ${pathname}`);
    } catch (err) {
      const status = err.status || 500;
      const code = err.code || 'INTERNAL_ERROR';
      if (status >= 500 && code !== 'QUEUE_FULL' && code !== 'QUEUE_TIMEOUT' && code !== 'SHUTTING_DOWN') {
        logger.error(`Request ${reqId} failed:`, err.message);
      }
      const extraHeaders = err.retryAfterSec ? { 'Retry-After': err.retryAfterSec } : {};
      return sendError(req, res, status, code, err.message, {
        request_id: reqId,
        headers: extraHeaders,
      });
    }
  }

  return {
    handleRequest,
    stop: () => asyncJobs.clear(),
  };
}

module.exports = { createRouter };
