'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/**
 * Lightweight zero-dependency .env loader.
 * Does not overwrite existing environment variables.
 */
function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // Ignore unreadable .env files
  }
}

loadDotEnv(path.join(process.cwd(), '.env'));

function envInt(name, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function envBool(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const lower = raw.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(lower)) return true;
  if (['0', 'false', 'no', 'off'].includes(lower)) return false;
  return fallback;
}

function envList(name, fallback = []) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const cpuCount = Math.max(1, os.cpus()?.length || 2);
const configuredConcurrent = envInt('MAX_CONCURRENT', 0, 0, 512);
const maxConcurrent =
  configuredConcurrent > 0
    ? configuredConcurrent
    : Math.max(4, Math.min(64, Math.floor(cpuCount * 1.5)));

const defaultTmpRoot = path.join(os.tmpdir(), 'compilebox-sandbox');

const config = {
  host: process.env.HOST || '0.0.0.0',
  port: envInt('PORT', 8080, 1, 65535),
  workers: envInt('WORKERS', 1, 1, 32),

  sandboxBackend: (process.env.SANDBOX_BACKEND || 'auto').trim().toLowerCase(),

  cpuCount,
  maxConcurrent,
  maxQueueSize: envInt('MAX_QUEUE_SIZE', 2000, 1, 50000),
  queueTimeoutMs: envInt('QUEUE_TIMEOUT_MS', 15000, 100, 120000),

  defaultTimeoutMs: envInt('DEFAULT_TIMEOUT_MS', 3000, 100, 30000),
  maxTimeoutMs: envInt('MAX_TIMEOUT_MS', 10000, 200, 60000),
  compileTimeoutMs: envInt('COMPILE_TIMEOUT_MS', 12000, 1000, 60000),

  defaultMemoryMb: envInt('DEFAULT_MEMORY_MB', 256, 32, 2048),
  maxMemoryMb: envInt('MAX_MEMORY_MB', 512, 64, 4096),

  maxOutputBytes: envInt('MAX_OUTPUT_BYTES', 65536, 1024, 2 * 1024 * 1024),
  maxSourceBytes: envInt('MAX_SOURCE_BYTES', 65536, 1024, 1024 * 1024),
  maxStdinBytes: envInt('MAX_STDIN_BYTES', 65536, 0, 1024 * 1024),
  maxBodyBytes: envInt('MAX_BODY_BYTES', 262144, 4096, 4 * 1024 * 1024),
  maxFiles: envInt('MAX_FILES', 10, 0, 50),
  maxTestCases: envInt('MAX_TEST_CASES', 25, 1, 100),
  maxPids: envInt('MAX_PIDS', 64, 16, 512),
  maxFileSizeKb: envInt('MAX_FILE_SIZE_KB', 10240, 256, 262144),

  resultCacheEnabled: envBool('RESULT_CACHE_ENABLED', true),
  resultCacheMaxEntries: envInt('RESULT_CACHE_MAX_ENTRIES', 5000, 0, 100000),
  resultCacheTtlMs: envInt('RESULT_CACHE_TTL_MS', 300000, 1000, 86400000),

  binaryCacheEnabled: envBool('BINARY_CACHE_ENABLED', true),
  binaryCacheMaxEntries: envInt('BINARY_CACHE_MAX_ENTRIES', 1000, 0, 20000),
  binaryCacheTtlMs: envInt('BINARY_CACHE_TTL_MS', 600000, 1000, 86400000),

  singleFlightEnabled: envBool('SINGLE_FLIGHT_ENABLED', true),

  apiKeys: envList('API_KEYS', []),
  hmacSecret: process.env.HMAC_SECRET || '',
  corsOrigins: envList('CORS_ORIGINS', ['*']),
  trustProxy: envBool('TRUST_PROXY', true),

  rateLimitEnabled: envBool('RATE_LIMIT_ENABLED', true),
  rateLimitMax: envInt('RATE_LIMIT_MAX', 120, 1, 100000),
  rateLimitWindowMs: envInt('RATE_LIMIT_WINDOW_MS', 60000, 1000, 3600000),

  maxAsyncJobs: envInt('MAX_ASYNC_JOBS', 5000, 100, 100000),
  asyncJobTtlMs: envInt('ASYNC_JOB_TTL_MS', 120000, 5000, 3600000),

  sandboxTmpDir: process.env.SANDBOX_TMP_DIR
    ? path.resolve(process.env.SANDBOX_TMP_DIR)
    : defaultTmpRoot,

  enableTestPage: envBool('ENABLE_TEST_PAGE', true),
  logLevel: (process.env.LOG_LEVEL || 'info').trim().toLowerCase(),

  isWindows: process.platform === 'win32',
  isLinux: process.platform === 'linux',
  version: '1.0.0',
};

const LOG_PRIORITY = { debug: 10, info: 20, warn: 30, error: 40 };
const minLevel = LOG_PRIORITY[config.logLevel] ?? 20;

const logger = {
  debug: (...args) => {
    if (minLevel <= 10) console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'debug', msg: args }));
  },
  info: (...args) => {
    if (minLevel <= 20) console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', msg: args }));
  },
  warn: (...args) => {
    if (minLevel <= 30) console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'warn', msg: args }));
  },
  error: (...args) => {
    if (minLevel <= 40) console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', msg: args }));
  },
};

module.exports = { config, logger };
