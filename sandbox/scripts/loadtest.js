'use strict';

/**
 * Zero-dependency load & concurrency benchmark for CompileBox Sandbox.
 *
 * Usage:
 *   node scripts/loadtest.js --url http://localhost:8080 --lang python --requests 500 --concurrency 100
 *   node scripts/loadtest.js --url http://localhost:8080 --lang python --requests 100 --concurrency 25 --unique
 */
const http = require('node:http');
const https = require('node:https');

function parseArgs(argv) {
  const opts = {
    url: 'http://localhost:8080',
    lang: 'javascript',
    requests: 300,
    concurrency: 50,
    unique: false,
    apiKey: '',
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--lang' && argv[i + 1]) opts.lang = argv[++i];
    else if (a === '--requests' && argv[i + 1]) opts.requests = Number(argv[++i]);
    else if (a === '--concurrency' && argv[i + 1]) opts.concurrency = Number(argv[++i]);
    else if (a === '--api-key' && argv[i + 1]) opts.apiKey = argv[++i];
    else if (a === '--unique') opts.unique = true;
  }
  return opts;
}

const SNIPPETS = {
  javascript: (n) => `console.log("ok ${n}");`,
  python: (n) => `print("ok ${n}")`,
  sql: (n) => `SELECT ${n} AS n;`,
  rust: (n) => `fn main() { println!("ok ${n}"); }`,
  java: (n) => `public class Main { public static void main(String[] a) { System.out.println("ok ${n}"); } }`,
};

function postJson(targetUrl, bodyStr, apiKey, agent) {
  const u = new URL(targetUrl);
  const lib = u.protocol === 'https:' ? https : http;
  const headers = {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(bodyStr),
  };
  if (apiKey) headers['X-API-Key'] = apiKey;

  return new Promise((resolve) => {
    const t0 = performance.now();
    const req = lib.request(
      {
        hostname: u.hostname,
        port: u.port || (u.protocol === 'https:' ? 443 : 80),
        path: u.pathname + u.search,
        method: 'POST',
        headers,
        agent,
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          const latency = performance.now() - t0;
          let parsed = null;
          try { parsed = JSON.parse(data); } catch {}
          resolve({
            status: res.statusCode,
            cache: res.headers['x-cache'] || '',
            ok: Boolean(parsed?.ok),
            latency,
          });
        });
      }
    );
    req.on('error', () => resolve({ status: 0, cache: '', ok: false, latency: performance.now() - t0 }));
    req.write(bodyStr);
    req.end();
  });
}

async function main() {
  const opts = parseArgs(process.argv);
  const endpoint = `${opts.url.replace(/\/+$/, '')}/api/v1/run/${opts.lang}`;
  const snippetFn = SNIPPETS[opts.lang] || SNIPPETS.javascript;
  const lib = endpoint.startsWith('https:') ? https : http;
  const agent = new lib.Agent({ keepAlive: true, maxSockets: opts.concurrency });

  console.log(`Load test: ${opts.requests} requests | concurrency=${opts.concurrency} | unique=${opts.unique} | -> ${endpoint}`);

  let nextIdx = 0;
  let ok = 0, fail = 0, hits = 0, coalesced = 0, rateLimited = 0, queueRejected = 0;
  const latencies = [];
  const tStart = performance.now();

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= opts.requests) return;
      const body = JSON.stringify({
        code: snippetFn(opts.unique ? idx : 1),
        ...(opts.unique ? { no_cache: true } : {}),
      });
      const r = await postJson(endpoint, body, opts.apiKey, agent);
      latencies.push(r.latency);
      if (r.ok) ok++;
      else fail++;
      if (r.cache === 'HIT') hits++;
      if (r.cache === 'COALESCED') coalesced++;
      if (r.status === 429) rateLimited++;
      if (r.status === 503) queueRejected++;
    }
  }

  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  const totalMs = performance.now() - tStart;
  agent.destroy();

  latencies.sort((a, b) => a - b);
  const pct = (p) => Math.round(latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] || 0);
  const rps = Math.round((opts.requests / Math.max(totalMs, 1)) * 1000);

  console.log('--- Results ---');
  console.log(`Total time : ${Math.round(totalMs)} ms`);
  console.log(`Throughput : ${rps} req/s`);
  console.log(`OK / Fail  : ${ok} / ${fail}`);
  console.log(`Cache HIT  : ${hits} | Coalesced: ${coalesced}`);
  console.log(`429 / 503  : ${rateLimited} / ${queueRejected}`);
  console.log(`Latency ms : p50=${pct(0.5)}  p95=${pct(0.95)}  p99=${pct(0.99)}  max=${pct(1)}`);
}

main();
