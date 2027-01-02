'use strict';

const cluster = require('node:cluster');
const http = require('node:http');

const { config, logger } = require('./config');
const { detectLanguages } = require('./languages');
const { ExecutionQueue } = require('./queue');
const { RateLimiter } = require('./rateLimiter');
const { SandboxExecutor } = require('./executor');
const { createRouter } = require('./router');

async function startWorker() {
  const langSummary = await detectLanguages();
  const executor = new SandboxExecutor(config);
  const backendInfo = await executor.init();

  const queue = new ExecutionQueue({
    maxConcurrent: config.maxConcurrent,
    maxQueueSize: config.maxQueueSize,
    queueTimeoutMs: config.queueTimeoutMs,
  });

  const rateLimiter = new RateLimiter({
    enabled: config.rateLimitEnabled,
    maxRequests: config.rateLimitMax,
    windowMs: config.rateLimitWindowMs,
  });

  const router = createRouter({ config, executor, queue, rateLimiter, logger });

  const server = http.createServer((req, res) => {
    router.handleRequest(req, res);
  });

  // Tuned for thousands of concurrent keep-alive connections
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.requestTimeout = Math.max(30000, config.queueTimeoutMs + config.maxTimeoutMs + config.compileTimeoutMs);
  server.maxHeadersCount = 64;

  server.listen(config.port, config.host, () => {
    logger.info(
      `CompileBox Sandbox v${config.version} listening on http://${config.host}:${config.port} ` +
        `| backend=${backendInfo.backend} | languages=${langSummary.available}/${langSummary.total} available ` +
        `| maxConcurrent=${config.maxConcurrent} | maxQueue=${config.maxQueueSize} ` +
        `| cache=${config.resultCacheEnabled ? 'on' : 'off'} | auth=${config.apiKeys.length > 0 ? 'on' : 'off'}`
    );
  });

  // Graceful shutdown
  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close();
    await queue.drain(10000);
    router.stop();
    rateLimiter.stop();
    executor.stop();
    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception:', err.stack || err.message);
  });
  process.on('unhandledRejection', (err) => {
    logger.error('Unhandled rejection:', err?.stack || err);
  });

  return { server, executor, queue, rateLimiter, router };
}

if (require.main === module) {
  if (config.workers > 1 && cluster.isPrimary) {
    logger.info(`Starting CompileBox primary with ${config.workers} workers`);
    for (let i = 0; i < config.workers; i++) {
      cluster.fork();
    }
    cluster.on('exit', (worker, code) => {
      if (!worker.exitedAfterDisconnect) {
        logger.warn(`Worker ${worker.process.pid} exited (code=${code}); restarting...`);
        cluster.fork();
      }
    });
  } else {
    startWorker().catch((err) => {
      logger.error('Fatal startup error:', err.stack || err.message);
      process.exit(1);
    });
  }
}

module.exports = { startWorker };
