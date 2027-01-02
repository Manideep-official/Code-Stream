'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');

// Inject secret env var to verify student code can NEVER read server secrets
process.env.SECRET_TEST_CANARY = 'TOP_SECRET_CANARY_VALUE_999';
process.env.RATE_LIMIT_ENABLED = 'false';

const { config, logger } = require('../src/config');
const { detectLanguages, listLanguages } = require('../src/languages');
const { ExecutionQueue } = require('../src/queue');
const { RateLimiter } = require('../src/rateLimiter');
const { SandboxExecutor } = require('../src/executor');
const { createRouter } = require('../src/router');

async function startTestServer(overrides = {}) {
  const cfg = {
    ...config,
    apiKeys: [],
    hmacSecret: '',
    rateLimitEnabled: false,
    resultCacheEnabled: true,
    binaryCacheEnabled: true,
    singleFlightEnabled: true,
    ...overrides,
  };
  await detectLanguages();
  const executor = new SandboxExecutor(cfg);
  await executor.init();
  const queue = new ExecutionQueue({ maxConcurrent: 6, maxQueueSize: 200, queueTimeoutMs: 10000 });
  const rateLimiter = new RateLimiter({
    enabled: cfg.rateLimitEnabled,
    maxRequests: cfg.rateLimitMax,
    windowMs: cfg.rateLimitWindowMs,
  });
  const router = createRouter({ config: cfg, executor, queue, rateLimiter, logger: { info() {}, warn() {}, error() {}, debug() {} } });
  const server = http.createServer((req, res) => router.handleRequest(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(method, path, body = null, headers = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body !== null ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== null ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, headers: res.headers, text, json };
  }

  async function close() {
    server.close();
    await queue.drain(3000);
    router.stop();
    rateLimiter.stop();
    executor.stop();
  }

  return { baseUrl, request, close, executor, queue };
}

let ctx;
let availIds = new Set();

test.before(async () => {
  ctx = await startTestServer();
  availIds = new Set(listLanguages({ available: true }).map((l) => l.id));
});

test.after(async () => {
  if (ctx) await ctx.close();
});

test('GET /, /api/v1/health, /api/v1/metrics, and /test', async () => {
  const root = await ctx.request('GET', '/');
  assert.equal(root.status, 200);
  assert.equal(root.json.status, 'ok');
  assert.ok(root.json.languages_total >= 35);

  const health = await ctx.request('GET', '/api/v1/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);
  assert.equal(health.json.status, 'healthy');

  const prom = await ctx.request('GET', '/api/v1/metrics');
  assert.equal(prom.status, 200);
  assert.match(prom.text, /compilebox_requests_total/);

  const testPage = await ctx.request('GET', '/test');
  assert.equal(testPage.status, 200);
  assert.match(testPage.headers.get('content-type') || '', /text\/html/);
  assert.match(testPage.text, /CompileBox Sandbox/);
});

test('GET /api/v1/languages filtering and detail endpoint', async () => {
  const all = await ctx.request('GET', '/api/v1/languages');
  assert.equal(all.status, 200);
  assert.ok(all.json.count >= 35);

  const avail = await ctx.request('GET', '/api/v1/languages?available=true');
  assert.equal(avail.status, 200);
  assert.ok(avail.json.count >= 3);
  assert.ok(avail.json.languages.every((l) => l.available));

  const search = await ctx.request('GET', '/api/v1/languages?search=sql');
  assert.equal(search.status, 200);
  assert.ok(search.json.languages.some((l) => l.id === 'sql'));

  const detail = await ctx.request('GET', '/api/v1/languages/py');
  assert.equal(detail.status, 200);
  assert.equal(detail.json.language.id, 'python');
  assert.equal(detail.json.language.endpoint, '/api/v1/run/python');
});

test('All available languages execute cleanly via /api/v1/run/{lang}', async () => {
  const langs = listLanguages({ available: true });
  for (const lang of langs) {
    // Skip dotnet C# only if offline template fails in restricted env, otherwise verify
    const res = await ctx.request('POST', lang.endpoint, {
      code: lang.starter,
      timeout_ms: lang.id === 'csharp' ? 10000 : 8000,
    });
    assert.equal(res.status, 200, `${lang.id} returned HTTP ${res.status}`);
    if (lang.id === 'csharp' && !res.json.ok && /NuGet|restore|NETSDK|project\.assets/i.test(res.json.stderr || '')) {
      console.log(`  [skip note] csharp offline template unavailable: ${res.json.stderr.slice(0, 120)}`);
      continue;
    }
    assert.equal(res.json.ok, true, `${lang.id} failed: status=${res.json.status} stderr=${res.json.stderr}`);
    assert.equal(res.json.exit_code, 0, `${lang.id} exit code ${res.json.exit_code}`);
    assert.ok(res.json.stdout.length > 0, `${lang.id} produced empty stdout`);
  }
});

test('Aliases and unified /api/v1/execute work', async () => {
  if (availIds.has('javascript')) {
    const r1 = await ctx.request('POST', '/api/v1/run/js', { code: 'console.log("alias-js")', no_cache: true });
    assert.equal(r1.json.ok, true);
    assert.equal(r1.json.stdout.trim(), 'alias-js');

    const r2 = await ctx.request('POST', '/api/v1/execute', { language: 'node', code: 'console.log("unified")', no_cache: true });
    assert.equal(r2.json.ok, true);
    assert.equal(r2.json.stdout.trim(), 'unified');
  }
  if (availIds.has('python')) {
    const r3 = await ctx.request('POST', '/api/v1/run/py', { code: 'print("alias-py")', no_cache: true });
    assert.equal(r3.json.ok, true);
    assert.equal(r3.json.stdout.trim(), 'alias-py');
  }
});

test('stdin, CLI args, and multi-file execution work', async () => {
  if (availIds.has('python')) {
    const res = await ctx.request('POST', '/api/v1/run/python', {
      code: 'import sys, helper\na, b = map(int, input().split())\nprint(helper.add(a, b), sys.argv[1])',
      stdin: '12 30\n',
      args: ['ARG1'],
      files: [{ name: 'helper.py', content: 'def add(x, y): return x + y\n' }],
      no_cache: true,
    });
    assert.equal(res.json.ok, true, res.json.stderr);
    assert.equal(res.json.stdout.trim(), '42 ARG1');
  }
});

test('Auto-grading test_cases with hidden case redaction', async () => {
  if (availIds.has('python')) {
    const res = await ctx.request('POST', '/api/v1/run/python', {
      code: 'a, b = map(int, input().split())\nprint(a + b)',
      test_cases: [
        { input: '2 3', expected_output: '5', hidden: false },
        { input: '10 20', expected_output: '30', hidden: true },
        { input: '4 4', expected_output: '9', hidden: false },
      ],
      no_cache: true,
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.passed, 2);
    assert.equal(res.json.total, 3);
    assert.equal(res.json.results[1].hidden, true);
    assert.equal(res.json.results[1].expected_output, undefined);
    assert.equal(res.json.results[1].actual_output, undefined);
    assert.equal(res.json.results[2].status, 'wrong_answer');
  }

  if (availIds.has('sql')) {
    const sqlRes = await ctx.request('POST', '/api/v1/run/sql', {
      code: 'SELECT 21 * 2 AS ans;',
      test_cases: [{ input: '', expected_output: 'ans\n---\n42', hidden: false }],
      no_cache: true,
    });
    assert.equal(sqlRes.json.passed, 1, JSON.stringify(sqlRes.json));
  }
});

test('Result cache HIT and single-flight request coalescing', async () => {
  const snippet = 'console.log("cache-test-" + (20 + 22));';
  const miss = await ctx.request('POST', '/api/v1/run/javascript', { code: snippet });
  assert.equal(miss.json.ok, true);
  assert.equal(miss.headers.get('x-cache'), 'MISS');

  const hit = await ctx.request('POST', '/api/v1/run/javascript', { code: snippet });
  assert.equal(hit.json.ok, true);
  assert.equal(hit.headers.get('x-cache'), 'HIT');
  assert.equal(hit.json.cached, true);

  // Single-flight coalescing on cold key
  const uniqueCode = `console.log("sf-${Date.now()}-${Math.random()}");`;
  const burst = await Promise.all(
    Array.from({ length: 15 }, () => ctx.request('POST', '/api/v1/run/javascript', { code: uniqueCode }))
  );
  assert.ok(burst.every((r) => r.json.ok));
  const coalescedCount = burst.filter((r) => r.headers.get('x-cache') === 'COALESCED').length;
  assert.ok(coalescedCount >= 10, `Expected >=10 coalesced requests, got ${coalescedCount}`);
});

test('Compiled binary cache skips recompilation for identical source with new stdin', async () => {
  if (!availIds.has('java')) return;
  const code = 'import java.util.*; public class Main { public static void main(String[] args) { Scanner s = new Scanner(System.in); System.out.println("HELLO-" + s.nextLine()); } }';
  const r1 = await ctx.request('POST', '/api/v1/run/java', { code, stdin: 'ONE\n' });
  assert.equal(r1.json.ok, true, r1.json.stderr);
  assert.equal(r1.json.stdout.trim(), 'HELLO-ONE');
  assert.equal(r1.json.compile_cache_hit, false);

  const r2 = await ctx.request('POST', '/api/v1/run/java', { code, stdin: 'TWO\n' });
  assert.equal(r2.json.ok, true, r2.json.stderr);
  assert.equal(r2.json.stdout.trim(), 'HELLO-TWO');
  assert.equal(r2.json.compile_cache_hit, true);
  assert.equal(r2.json.compile_time_ms, 0);
});

test('Security guardrails: timeout, output limit, env scrubbing, path traversal, compile error', async () => {
  // Timeout
  const tOut = await ctx.request('POST', '/api/v1/run/javascript', {
    code: 'while (true) {}',
    timeout_ms: 400,
    no_cache: true,
  });
  assert.equal(tOut.json.ok, false);
  assert.equal(tOut.json.status, 'timeout');

  // Output flood cap (use synchronous fd write so Node actually flushes bytes to stdout)
  const flood = await ctx.request('POST', '/api/v1/run/javascript', {
    code: 'const fs = require("node:fs"); const buf = Buffer.alloc(4096, "A"); while (true) { fs.writeSync(1, buf); }',
    timeout_ms: 2000,
    no_cache: true,
  });
  assert.equal(flood.json.status, 'output_limit');
  assert.equal(flood.json.truncated, true);

  // Environment scrubbing: server secret MUST NOT be readable by student code
  const envLeak = await ctx.request('POST', '/api/v1/run/javascript', {
    code: 'console.log(process.env.SECRET_TEST_CANARY || "SCRUBBED");',
    no_cache: true,
  });
  assert.equal(envLeak.json.stdout.trim(), 'SCRUBBED');

  // Path traversal blocked
  const trav = await ctx.request('POST', '/api/v1/run/javascript', {
    code: 'console.log(1)',
    files: [{ name: '../../evil.js', content: 'console.log(2)' }],
  });
  assert.equal(trav.status, 400);
  assert.equal(trav.json.code, 'INVALID_FILENAME');

  // Unsupported language
  const badLang = await ctx.request('POST', '/api/v1/run/nonexistentlang', { code: 'x' });
  assert.equal(badLang.status, 404);
  assert.equal(badLang.json.code, 'UNSUPPORTED_LANGUAGE');

  // Compile error
  if (availIds.has('java')) {
    const ce = await ctx.request('POST', '/api/v1/run/java', {
      code: 'public class Main { broken syntax !!! }',
      no_cache: true,
    });
    assert.equal(ce.json.ok, false);
    assert.equal(ce.json.status, 'compile_error');
  }
});

test('Batch endpoint and async job polling work', async () => {
  const batch = await ctx.request('POST', '/api/v1/batch', {
    submissions: [
      { language: 'javascript', code: 'console.log(1+1)' },
      { language: 'javascript', code: 'console.log(2+2)' },
      { language: 'unknown', code: 'x' },
    ],
  });
  assert.equal(batch.status, 200);
  assert.equal(batch.json.count, 3);
  assert.equal(batch.json.results[0].stdout.trim(), '2');
  assert.equal(batch.json.results[1].stdout.trim(), '4');
  assert.equal(batch.json.results[2].ok, false);

  const sub = await ctx.request('POST', '/api/v1/run/javascript', {
    code: 'console.log("async-ok")',
    async: true,
    no_cache: true,
  });
  assert.equal(sub.status, 202);
  assert.ok(sub.json.job_id);

  let job = null;
  for (let i = 0; i < 40; i++) {
    const poll = await ctx.request('GET', sub.json.poll_url);
    if (poll.status === 200 && poll.json.status === 'done') {
      job = poll.json;
      break;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.ok(job, 'Async job did not complete');
  assert.equal(job.result.stdout.trim(), 'async-ok');
});

test('API key auth, HMAC signature, and rate limiting', async () => {
  const secret = 'hmac-test-secret';
  const authSrv = await startTestServer({
    apiKeys: ['key-alpha'],
    hmacSecret: secret,
    rateLimitEnabled: true,
    rateLimitMax: 2,
    rateLimitWindowMs: 10000,
  });

  try {
    const noKey = await authSrv.request('POST', '/api/v1/run/javascript', { code: 'console.log(1)' });
    assert.equal(noKey.status, 401);

    const payload = JSON.stringify({ code: 'console.log("auth-ok")' });
    const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');

    const badSig = await authSrv.request('POST', '/api/v1/run/javascript', payload, {
      'X-API-Key': 'key-alpha',
      'X-Signature': 'sha256=0000',
    });
    assert.equal(badSig.status, 401);

    const ok1 = await authSrv.request('POST', '/api/v1/run/javascript', payload, {
      'X-API-Key': 'key-alpha',
      'X-Signature': sig,
    });
    assert.equal(ok1.status, 200);
    assert.equal(ok1.json.stdout.trim(), 'auth-ok');

    const ok2 = await authSrv.request('POST', '/api/v1/run/javascript', payload, {
      'X-API-Key': 'key-alpha',
      'X-Signature': sig,
    });
    assert.equal(ok2.status, 200);

    const limited = await authSrv.request('POST', '/api/v1/run/javascript', payload, {
      'X-API-Key': 'key-alpha',
      'X-Signature': sig,
    });
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get('retry-after'));
  } finally {
    await authSrv.close();
  }
});
