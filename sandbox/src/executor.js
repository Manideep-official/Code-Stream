'use strict';

const crypto = require('node:crypto');
const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

const { sanitizeFlags } = require('./languages');
const { LRUCache, SingleFlight, safeRemoveArtifact } = require('./cache');
const { logger } = require('./config');

const SANDBOX_SCRIPT = path.resolve(__dirname, '..', 'scripts', 'sandbox-exec.sh');

const PY_SQLITE_RUNNER = `
import sqlite3, sys, json

sql = open(sys.argv[1], 'r', encoding='utf-8').read()
con = sqlite3.connect(':memory:', timeout=2.0)
# Abort runaway queries (e.g. recursive CTE / huge cross join)
steps = [0]
def guard():
    steps[0] += 1
    return 1 if steps[0] > 500 else 0
con.set_progress_handler(guard, 50000)

cur = con.cursor()
def split_sql(text):
    stmts, buf = [], []
    in_s, in_d, in_c, in_bc = False, False, False, False
    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        nxt = text[i+1] if i + 1 < n else ''
        if in_c:
            if ch == '\\n':
                in_c = False
            i += 1
            continue
        if in_bc:
            if ch == '*' and nxt == '/':
                in_bc = False
                i += 2
                continue
            i += 1
            continue
        if not in_s and not in_d:
            if ch == '-' and nxt == '-':
                in_c = True
                i += 2
                continue
            if ch == '/' and nxt == '*':
                in_bc = True
                i += 2
                continue
        if ch == "'" and not in_d:
            in_s = not in_s
        elif ch == '"' and not in_s:
            in_d = not in_d
        elif ch == ';' and not in_s and not in_d:
            s = ''.join(buf).strip()
            if s: stmts.append(s)
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    tail = ''.join(buf).strip()
    if tail: stmts.append(tail)
    return stmts

stmts = split_sql(sql)
had_output = False
for stmt in stmts:
    cur.execute(stmt)
    if cur.description:
        had_output = True
        headers = [d[0] for d in cur.description]
        rows = cur.fetchmany(500)
        str_rows = [[('NULL' if v is None else str(v)) for v in r] for r in rows]
        widths = [len(h) for h in headers]
        for r in str_rows:
            for j, val in enumerate(r):
                if len(val) > widths[j]: widths[j] = min(len(val), 60)
        def fmt(vals):
            return ' | '.join(v[:60].ljust(widths[j]) for j, v in enumerate(vals))
        print(fmt(headers))
        print('-+-'.join('-' * w for w in widths))
        for r in str_rows:
            print(fmt(r))
        if len(rows) == 500:
            print('... (output capped at 500 rows)')
        print()
con.commit()
con.close()
if not had_output:
    print(f'Query executed successfully ({len(stmts)} statement(s)).')
`;

function checkCommandWorks(cmd, args) {
  return new Promise((resolve) => {
    try {
      const p = execFile(cmd, args, { timeout: 3000, windowsHide: true }, (err) => {
        resolve(!err);
      });
      p.on('error', () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}

/**
 * Validate relative filename for multi-file student submissions.
 * Blocks path traversal, absolute paths, drive letters, hidden dotfiles.
 */
function sanitizeRelativeFilename(name) {
  if (typeof name !== 'string') return null;
  const normalized = name.replace(/\\/g, '/').trim();
  if (!normalized || normalized.length > 100) return null;
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) return null;
  if (normalized.includes('\0')) return null;
  const parts = normalized.split('/');
  for (const part of parts) {
    if (!part || part === '.' || part === '..') return null;
    if (!/^[A-Za-z0-9._-]+$/.test(part)) return null;
  }
  return parts.join('/');
}

/**
 * Extract primary Java class name for javac/java execution.
 */
function analyzeJavaSource(code) {
  // Prefer `public class Name`
  const pubMatch = code.match(/\bpublic\s+(?:final\s+|abstract\s+)?class\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
  if (pubMatch) return { filename: `${pubMatch[1]}.java`, mainClass: pubMatch[1], compact: false };

  // Next, any class containing `static void main`
  const classRe = /\bclass\s+([A-Za-z_$][A-Za-z0-9_$]*)/g;
  const classes = [];
  let m;
  while ((m = classRe.exec(code)) !== null) classes.push(m[1]);
  if (classes.length === 1) {
    return { filename: `${classes[0]}.java`, mainClass: classes[0], compact: false };
  }
  if (classes.length > 1) {
    if (classes.includes('Main')) return { filename: 'Main.java', mainClass: 'Main', compact: false };
    return { filename: `${classes[0]}.java`, mainClass: classes[0], compact: false };
  }

  // Java 21+/25 compact source file (`void main() { ... }`)
  if (/\bvoid\s+main\s*\(/.test(code)) {
    return { filename: 'Main.java', mainClass: 'Main', compact: true };
  }
  return { filename: 'Main.java', mainClass: 'Main', compact: false };
}

function compareOutput(actual, expected, mode = 'trimmed') {
  const norm = (s) => String(s || '').replace(/\r\n/g, '\n');
  const a = norm(actual);
  const e = norm(expected);
  if (mode === 'exact') return a === e;
  if (mode === 'ignore_whitespace') {
    return a.replace(/\s+/g, '') === e.replace(/\s+/g, '');
  }
  // Default: trimmed trailing/leading whitespace and per-line trailing spaces
  const trimLines = (s) =>
    s
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n')
      .trim();
  return trimLines(a) === trimLines(e);
}

/**
 * Kill a spawned process AND all its descendant processes (prevents fork bombs / hanging children).
 */
function killProcessTree(child, isWindows) {
  if (!child || !child.pid) return;
  try {
    if (isWindows) {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      killer.on('error', () => {
        try { child.kill('SIGKILL'); } catch {}
      });
    } else {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        try { child.kill('SIGKILL'); } catch {}
      }
    }
  } catch {
    // Process already exited
  }
}

class SandboxExecutor {
  constructor(config) {
    this.config = config;
    this.backend = 'subprocess';
    this.securityLevel = 'dev-restricted-subprocess';
    this.dotnetTemplateDir = null;
    this.dotnetInitPromise = null;

    this.tmpRoot = config.sandboxTmpDir;
    this.artifactRoot = path.join(this.tmpRoot, 'artifacts');
    this.runsRoot = path.join(this.tmpRoot, 'runs');

    this.resultCache = new LRUCache({
      maxEntries: config.resultCacheEnabled ? config.resultCacheMaxEntries : 0,
      ttlMs: config.resultCacheTtlMs,
    });

    this.binaryCache = new LRUCache({
      maxEntries: config.binaryCacheEnabled ? config.binaryCacheMaxEntries : 0,
      ttlMs: config.binaryCacheTtlMs,
      onEvict: safeRemoveArtifact,
    });

    this.singleFlight = new SingleFlight();

    this.stats = {
      executions_total: 0,
      compilations_total: 0,
      compile_cache_hits: 0,
      timeouts_total: 0,
      errors_total: 0,
    };
  }

  async init() {
    await fsp.mkdir(this.runsRoot, { recursive: true, mode: 0o700 });
    await fsp.mkdir(this.artifactRoot, { recursive: true, mode: 0o700 });

    // Clean any orphaned temp directories from prior crashes
    this.cleanupOldRuns().catch(() => {});

    // Detect strongest isolation backend available
    const requested = this.config.sandboxBackend;
    if (this.config.isLinux) {
      if (requested === 'subprocess') {
        this.backend = 'subprocess';
        this.securityLevel = 'restricted-subprocess';
      } else if (requested === 'bwrap' || requested === 'auto') {
        const bwrapOk = await checkCommandWorks('bwrap', [
          '--unshare-all',
          '--ro-bind', '/', '/',
          '--dev', '/dev',
          '--proc', '/proc',
          '--', '/bin/true',
        ]);
        if (bwrapOk) {
          this.backend = 'bwrap';
          this.securityLevel = 'linux-namespace-bwrap';
        } else if (requested === 'bwrap') {
          logger.warn('Requested backend "bwrap" unavailable (missing binary or user namespaces); falling back to rlimit.');
          this.backend = 'rlimit';
          this.securityLevel = 'linux-rlimit';
        } else {
          const hasPrlimit = await checkCommandWorks('prlimit', ['--version']);
          this.backend = hasPrlimit ? 'rlimit' : 'subprocess';
          this.securityLevel = hasPrlimit ? 'linux-rlimit' : 'restricted-subprocess';
        }
      } else if (requested === 'rlimit') {
        this.backend = 'rlimit';
        this.securityLevel = 'linux-rlimit';
      } else {
        this.backend = 'rlimit';
        this.securityLevel = 'linux-rlimit';
      }
    } else {
      this.backend = 'subprocess';
      this.securityLevel = 'dev-restricted-subprocess';
    }

    // Periodic cache expiry pruning
    this.pruneTimer = setInterval(() => {
      this.resultCache.pruneExpired();
      this.binaryCache.pruneExpired();
    }, 60000);
    if (this.pruneTimer.unref) this.pruneTimer.unref();

    logger.info(`Sandbox backend initialized: ${this.backend} (${this.securityLevel})`);
    return { backend: this.backend, securityLevel: this.securityLevel };
  }

  async cleanupOldRuns() {
    try {
      const entries = await fsp.readdir(this.runsRoot);
      const now = Date.now();
      for (const name of entries) {
        const full = path.join(this.runsRoot, name);
        try {
          const st = await fsp.stat(full);
          if (now - st.mtimeMs > 5 * 60 * 1000) {
            await fsp.rm(full, { recursive: true, force: true });
          }
        } catch {}
      }
    } catch {}
  }

  stop() {
    if (this.pruneTimer) clearInterval(this.pruneTimer);
    this.binaryCache.clear();
  }

  /**
   * Build minimal scrubbed environment so student code never sees server secrets.
   */
  buildSafeEnv(workDir, extra = {}) {
    const base = {
      HOME: workDir,
      TMPDIR: workDir,
      TEMP: workDir,
      TMP: workDir,
      LANG: 'C.UTF-8',
      LC_ALL: 'C.UTF-8',
      PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
      DOTNET_CLI_TELEMETRY_OPTOUT: '1',
      DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1',
      DOTNET_NOLOGO: '1',
      NO_COLOR: '1',
    };
    // Windows requires SystemRoot / ComSpec / PATHEXT for executables & dotnet/java/rustup
    if (this.config.isWindows) {
      const realHome = process.env.USERPROFILE || process.env.HOME || '';
      for (const k of ['SystemRoot', 'WINDIR', 'ComSpec', 'PATHEXT', 'ProgramFiles', 'DOTNET_ROOT', 'RUSTUP_HOME', 'CARGO_HOME']) {
        if (process.env[k]) base[k] = process.env[k];
      }
      if (!base.RUSTUP_HOME && realHome) base.RUSTUP_HOME = path.join(realHome, '.rustup');
      if (!base.CARGO_HOME && realHome) base.CARGO_HOME = path.join(realHome, '.cargo');
      base.USERPROFILE = workDir;
      base.APPDATA = workDir;
      base.LOCALAPPDATA = workDir;
    } else {
      for (const k of ['GOCACHE', 'GOPATH', 'RUSTUP_HOME', 'CARGO_HOME', 'DOTNET_ROOT', 'NUGET_PACKAGES']) {
        if (process.env[k]) base[k] = process.env[k];
      }
    }
    return { ...base, ...extra };
  }

  /**
   * Spawn a process inside the configured sandbox backend with hard timeout,
   * stdout/stderr byte limits, and full process-tree termination.
   */
  spawnSandboxed({
    cmd,
    args = [],
    cwd,
    stdin = '',
    timeoutMs,
    memoryMb,
    memoryMode = 'strict',
    extraPids = 0,
    env = {},
    isCompile = false,
  }) {
    const useLinuxWrapper =
      this.config.isLinux &&
      !isCompile &&
      (this.backend === 'bwrap' || this.backend === 'rlimit') &&
      fs.existsSync(SANDBOX_SCRIPT);

    const cpuSec = Math.max(2, Math.ceil(timeoutMs / 1000) + 1);
    const maxPids = Math.max(this.config.maxPids, this.config.maxPids + extraPids);

    const finalCmd = useLinuxWrapper ? 'bash' : cmd;
    const finalArgs = useLinuxWrapper
      ? [
          SANDBOX_SCRIPT,
          this.backend,
          cwd,
          String(cpuSec),
          String(memoryMb),
          memoryMode,
          String(maxPids),
          String(this.config.maxFileSizeKb),
          '--',
          cmd,
          ...args,
        ]
      : args;

    const maxOut = this.config.maxOutputBytes;
    const startHr = process.hrtime.bigint();

    return new Promise((resolve) => {
      let child;
      let stdoutChunks = [];
      let stderrChunks = [];
      let stdoutLen = 0;
      let stderrLen = 0;
      let stdoutTruncated = false;
      let stderrTruncated = false;
      let timedOut = false;
      let outputExceeded = false;
      let settled = false;
      let timer = null;

      const finish = (exitCode, signal, spawnErr) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        const durationMs = Number((process.hrtime.bigint() - startHr) / 1000000n);
        let stdout = Buffer.concat(stdoutChunks).toString('utf8');
        let stderr = Buffer.concat(stderrChunks).toString('utf8');
        if (stdoutTruncated) stdout += '\n...[stdout truncated]';
        if (stderrTruncated) stderr += '\n...[stderr truncated]';
        if (spawnErr && !stderr) stderr = spawnErr.message;

        resolve({
          stdout,
          stderr,
          exitCode: typeof exitCode === 'number' ? exitCode : -1,
          signal: signal || null,
          timedOut,
          outputExceeded,
          truncated: stdoutTruncated || stderrTruncated,
          durationMs,
        });
      };

      try {
        child = spawn(finalCmd, finalArgs, {
          cwd,
          env: this.buildSafeEnv(cwd, env),
          detached: !this.config.isWindows,
          windowsHide: true,
          stdio: ['pipe', 'pipe', 'pipe'],
        });
      } catch (err) {
        return finish(-1, null, err);
      }

      timer = setTimeout(() => {
        if (!outputExceeded) timedOut = true;
        killProcessTree(child, this.config.isWindows);
      }, timeoutMs);
      if (timer.unref) timer.unref();

      const triggerOutputLimit = () => {
        if (outputExceeded) return;
        outputExceeded = true;
        if (timer) clearTimeout(timer);
        try { child.kill('SIGKILL'); } catch {}
        killProcessTree(child, this.config.isWindows);
      };

      child.stdout.on('data', (chunk) => {
        if (stdoutLen < maxOut) {
          const remaining = maxOut - stdoutLen;
          if (chunk.length > remaining) {
            stdoutChunks.push(chunk.subarray(0, remaining));
            stdoutLen = maxOut;
            stdoutTruncated = true;
            triggerOutputLimit();
          } else {
            stdoutChunks.push(chunk);
            stdoutLen += chunk.length;
          }
        } else if (chunk.length > 0) {
          stdoutTruncated = true;
          triggerOutputLimit();
        }
      });

      child.stderr.on('data', (chunk) => {
        if (stderrLen < maxOut) {
          const remaining = maxOut - stderrLen;
          if (chunk.length > remaining) {
            stderrChunks.push(chunk.subarray(0, remaining));
            stderrLen = maxOut;
            stderrTruncated = true;
            triggerOutputLimit();
          } else {
            stderrChunks.push(chunk);
            stderrLen += chunk.length;
          }
        } else if (chunk.length > 0) {
          stderrTruncated = true;
          triggerOutputLimit();
        }
      });

      child.on('error', (err) => finish(-1, null, err));
      child.on('close', (code, signal) => finish(code, signal, null));

      // Write stdin safely (ignore EPIPE if child exits before reading stdin)
      child.stdin.on('error', () => {});
      if (stdin && stdin.length > 0) {
        child.stdin.write(stdin);
      }
      child.stdin.end();
    });
  }

  /**
   * Build deterministic cache key for result caching & single-flight coalescing.
   */
  makeResultCacheKey({ langId, code, stdin, files, flags, args, testCases, matchMode, timeoutMs, memoryMb }) {
    const hash = crypto.createHash('sha256');
    hash.update(
      JSON.stringify({
        l: langId,
        c: code,
        i: stdin,
        f: files,
        fl: flags,
        a: args,
        tc: testCases,
        m: matchMode,
        t: timeoutMs,
        mem: memoryMb,
      })
    );
    return hash.digest('hex');
  }

  makeBinaryCacheKey({ langId, code, files, flags }) {
    const hash = crypto.createHash('sha256');
    hash.update(JSON.stringify({ l: langId, c: code, f: files, fl: flags }));
    return hash.digest('hex');
  }

  /**
   * Lazily initialize a reusable offline .NET template project for fast C# builds.
   */
  async ensureDotnetTemplate(workDir) {
    if (this.dotnetTemplateDir && fs.existsSync(path.join(this.dotnetTemplateDir, 'obj', 'project.assets.json'))) {
      return this.dotnetTemplateDir;
    }
    if (this.dotnetInitPromise) return this.dotnetInitPromise;

    this.dotnetInitPromise = (async () => {
      const tplDir = path.join(this.tmpRoot, 'dotnet-tpl');
      await fsp.mkdir(tplDir, { recursive: true });
      const res = await this.spawnSandboxed({
        cmd: 'dotnet',
        args: ['new', 'console', '-n', 'App', '-o', tplDir, '--force', '--no-restore'],
        cwd: tplDir,
        timeoutMs: 15000,
        memoryMb: 512,
        memoryMode: 'managed',
        extraPids: 64,
        isCompile: true,
      });
      // Attempt offline-friendly restore once (works with local NuGet cache bundled in SDK)
      if (res.exitCode === 0) {
        await this.spawnSandboxed({
          cmd: 'dotnet',
          args: ['restore', tplDir, '--verbosity', 'quiet'],
          cwd: tplDir,
          timeoutMs: 25000,
          memoryMb: 512,
          memoryMode: 'managed',
          extraPids: 64,
          isCompile: true,
        });
      }
      this.dotnetTemplateDir = tplDir;
      return tplDir;
    })().catch((err) => {
      this.dotnetInitPromise = null;
      throw err;
    });

    return this.dotnetInitPromise;
  }

  /**
   * Write primary source file + sanitized extra files into workDir.
   */
  async writeSourceFiles(workDir, mainFilename, code, extraFiles = []) {
    const mainPath = path.join(workDir, mainFilename);
    await fsp.mkdir(path.dirname(mainPath), { recursive: true });
    await fsp.writeFile(mainPath, code, 'utf8');

    for (const f of extraFiles) {
      const rel = sanitizeRelativeFilename(f.name);
      if (!rel || rel === mainFilename) continue;
      const target = path.join(workDir, rel);
      await fsp.mkdir(path.dirname(target), { recursive: true });
      await fsp.writeFile(target, String(f.content || ''), 'utf8');
    }
    return mainPath;
  }

  /**
   * Execute a student submission with optional caching, coalescing, compilation reuse,
   * and optional test_cases auto-grading.
   */
  async executeRequest(reqSpec, queue) {
    const {
      langDef,
      langState,
      code,
      stdin = '',
      files = [],
      args = [],
      flags: rawFlags = [],
      testCases = null,
      matchMode = 'trimmed',
      timeoutMs,
      memoryMb,
      noCache = false,
    } = reqSpec;

    const flags = sanitizeFlags(rawFlags);
    const cacheKey = this.makeResultCacheKey({
      langId: langDef.id,
      code,
      stdin,
      files,
      flags,
      args,
      testCases,
      matchMode,
      timeoutMs,
      memoryMb,
    });

    // 1. Check result cache (instant <1ms hit for classroom practice spikes!)
    if (!noCache && this.config.resultCacheEnabled) {
      const cached = this.resultCache.get(cacheKey);
      if (cached) {
        return { ...cached, cached: true, coalesced: false, queue_wait_ms: 0 };
      }
    }

    const doWork = () =>
      queue.schedule(async ({ queueWaitMs }) => {
        const result = await this._runUncached({
          langDef,
          langState,
          code,
          stdin,
          files,
          args,
          flags,
          testCases,
          matchMode,
          timeoutMs,
          memoryMb,
          noCache,
        });
        result.queue_wait_ms = queueWaitMs;
        result.cached = false;
        result.coalesced = false;

        // Only cache deterministic completed results (never internal errors/timeouts from overload)
        if (!noCache && this.config.resultCacheEnabled && result.status !== 'system_error') {
          this.resultCache.set(cacheKey, result);
        }
        return result;
      });

    // 2. Single-flight coalescing eliminates thundering herd on cold cache
    if (!noCache && this.config.singleFlightEnabled) {
      return this.singleFlight.run(cacheKey, doWork);
    }
    return doWork();
  }

  async _runUncached({
    langDef,
    langState,
    code,
    stdin,
    files,
    args,
    flags,
    testCases,
    matchMode,
    timeoutMs,
    memoryMb,
    noCache,
  }) {
    this.stats.executions_total++;
    const runId = crypto.randomBytes(8).toString('hex');
    const workDir = await fsp.mkdtemp(path.join(this.runsRoot, `${langDef.id}-${runId}-`));

    let artifactEntry = null;
    try {
      // Determine main filename (Java auto-detects public class name)
      let mainFilename = langDef.filename;
      let javaMeta = null;
      if (langDef.specialHandler === 'java') {
        javaMeta = analyzeJavaSource(code);
        mainFilename = javaMeta.filename;
      }

      const mainFile = await this.writeSourceFiles(workDir, mainFilename, code, files);

      // Special handler: SQL (SQLite via sqlite3 CLI or embedded Python sqlite3)
      if (langDef.specialHandler === 'sql') {
        return await this._runSql({ langDef, langState, workDir, mainFile, testCases, matchMode, timeoutMs, memoryMb });
      }

      let compileRes = null;
      let compileCacheHit = false;
      let runSpecBuilder = null;

      // Special handler: Java 25 compact source (`void main()`)
      if (langDef.specialHandler === 'java' && javaMeta?.compact) {
        runSpecBuilder = () => ({
          cmd: 'java',
          args: [`-Xmx${Math.max(64, Math.min(memoryMb, 512))}m`, mainFile, ...args],
        });
      } else if (langDef.compiled) {
        // Check compiled binary cache
        const binKey = this.makeBinaryCacheKey({ langId: langDef.id, code, files, flags });
        if (!noCache && this.config.binaryCacheEnabled) {
          const hit = this.binaryCache.get(binKey);
          if (hit && hit.artifact && fs.existsSync(hit.artifact)) {
            hit.refCount = (hit.refCount || 0) + 1;
            artifactEntry = hit;
            compileCacheHit = true;
            this.stats.compile_cache_hits++;
          }
        }

        if (!artifactEntry) {
          const artDir = path.join(this.artifactRoot, `${langDef.id}-${binKey.slice(0, 16)}-${runId}`);
          await fsp.mkdir(artDir, { recursive: true, mode: 0o700 });

          this.stats.compilations_total++;
          let compSpec;
          if (langDef.specialHandler === 'csharp') {
            compSpec = await this._prepareCsharpCompile({ langState, mainFile, artDir, workDir, flags });
          } else {
            compSpec = langDef.buildCompile({
              cmd: langState.cmd,
              key: langState.key,
              file: mainFile,
              outDir: artDir,
              flags,
            });
          }

          compileRes = await this.spawnSandboxed({
            cmd: compSpec.cmd,
            args: compSpec.args,
            cwd: compSpec.cwd || workDir,
            env: compSpec.env || {},
            timeoutMs: this.config.compileTimeoutMs,
            memoryMb: Math.max(memoryMb, 512),
            memoryMode: 'managed',
            extraPids: Math.max(32, langDef.extraPids || 0),
            isCompile: true,
          });

          if (compileRes.timedOut || compileRes.exitCode !== 0) {
            await fsp.rm(artDir, { recursive: true, force: true }).catch(() => {});
            if (compileRes.timedOut) this.stats.timeouts_total++;
            return {
              ok: false,
              language: langDef.id,
              version: langState.version,
              backend: this.backend,
              status: compileRes.timedOut ? 'compile_timeout' : 'compile_error',
              stdout: '',
              stderr: compileRes.stderr || compileRes.stdout || 'Compilation failed',
              exit_code: compileRes.exitCode,
              compile_time_ms: compileRes.durationMs,
              run_time_ms: 0,
              compile_cache_hit: false,
              truncated: compileRes.truncated,
            };
          }

          artifactEntry = {
            dir: artDir,
            artifact: compSpec.artifact,
            meta: compSpec.meta || javaMeta || {},
            refCount: 1,
            evicted: false,
          };

          if (!noCache && this.config.binaryCacheEnabled) {
            this.binaryCache.set(binKey, artifactEntry);
          } else {
            artifactEntry.ephemeral = true;
          }
        }

        const cachedArtifact = artifactEntry;
        if (langDef.specialHandler === 'csharp') {
          runSpecBuilder = () => {
            if (langState.key === 'mcs') {
              return { cmd: 'mono', args: [cachedArtifact.artifact, ...args] };
            }
            return { cmd: 'dotnet', args: [cachedArtifact.artifact, ...args] };
          };
        } else {
          runSpecBuilder = () =>
            langDef.buildRun({
              cmd: langState.cmd,
              key: langState.key,
              file: mainFile,
              outDir: cachedArtifact.dir,
              artifact: cachedArtifact.artifact,
              mainClass: cachedArtifact.meta?.mainClass || javaMeta?.mainClass,
              args,
              memoryMb,
            });
        }
      } else {
        runSpecBuilder = () =>
          langDef.buildRun({
            cmd: langState.cmd,
            key: langState.key,
            file: mainFile,
            outDir: workDir,
            args,
            memoryMb,
          });
      }

      // Execute single run OR test_cases suite
      if (Array.isArray(testCases) && testCases.length > 0) {
        const results = [];
        let passed = 0;
        let totalRunMs = 0;
        let anyTimeout = false;

        for (let i = 0; i < testCases.length; i++) {
          const tc = testCases[i];
          const tcInput = String(tc.input ?? '');
          const expected = String(tc.expected_output ?? '');
          const hidden = Boolean(tc.hidden);
          const runSpec = runSpecBuilder();

          const res = await this.spawnSandboxed({
            cmd: runSpec.cmd,
            args: runSpec.args,
            cwd: workDir,
            stdin: tcInput,
            env: runSpec.env || {},
            timeoutMs,
            memoryMb,
            memoryMode: langDef.memoryMode,
            extraPids: langDef.extraPids || 0,
          });

          totalRunMs += res.durationMs;
          const ok = !res.timedOut && !res.outputExceeded && res.exitCode === 0 && compareOutput(res.stdout, expected, matchMode);
          if (ok) passed++;
          if (res.timedOut) {
            anyTimeout = true;
            this.stats.timeouts_total++;
          }

          results.push({
            index: i,
            passed: ok,
            hidden,
            status: res.timedOut ? 'timeout' : res.outputExceeded ? 'output_limit' : res.exitCode !== 0 ? 'runtime_error' : ok ? 'accepted' : 'wrong_answer',
            exit_code: res.exitCode,
            run_time_ms: res.durationMs,
            ...(hidden
              ? {}
              : {
                  input: tcInput,
                  expected_output: expected,
                  actual_output: res.stdout,
                  stderr: res.stderr,
                }),
          });
        }

        const allPassed = passed === testCases.length;
        return {
          ok: true,
          language: langDef.id,
          version: langState.version,
          backend: this.backend,
          status: allPassed ? 'accepted' : anyTimeout ? 'timeout' : 'wrong_answer',
          passed,
          total: testCases.length,
          score: Number(((passed / testCases.length) * 100).toFixed(2)),
          results,
          compile_time_ms: compileRes ? compileRes.durationMs : 0,
          run_time_ms: totalRunMs,
          compile_cache_hit: compileCacheHit,
        };
      }

      // Single execution
      const runSpec = runSpecBuilder();
      const runRes = await this.spawnSandboxed({
        cmd: runSpec.cmd,
        args: runSpec.args,
        cwd: workDir,
        stdin,
        env: runSpec.env || {},
        timeoutMs,
        memoryMb,
        memoryMode: langDef.memoryMode,
        extraPids: langDef.extraPids || 0,
      });

      if (runRes.timedOut) this.stats.timeouts_total++;
      const status = runRes.outputExceeded
        ? 'output_limit'
        : runRes.timedOut
          ? 'timeout'
          : runRes.exitCode === 0
            ? 'ok'
            : 'runtime_error';

      return {
        ok: status === 'ok',
        language: langDef.id,
        version: langState.version,
        backend: this.backend,
        status,
        stdout: runRes.stdout,
        stderr: runRes.stderr,
        exit_code: runRes.exitCode,
        signal: runRes.signal,
        compile_time_ms: compileRes ? compileRes.durationMs : 0,
        run_time_ms: runRes.durationMs,
        compile_cache_hit: compileCacheHit,
        truncated: runRes.truncated,
      };
    } catch (err) {
      this.stats.errors_total++;
      logger.error(`Execution error (${langDef.id}):`, err.message);
      return {
        ok: false,
        language: langDef.id,
        version: langState.version,
        backend: this.backend,
        status: 'system_error',
        stdout: '',
        stderr: err.message,
        exit_code: -1,
        compile_time_ms: 0,
        run_time_ms: 0,
      };
    } finally {
      if (artifactEntry) {
        artifactEntry.refCount = Math.max(0, (artifactEntry.refCount || 1) - 1);
        if (artifactEntry.ephemeral || (artifactEntry.evicted && artifactEntry.refCount === 0)) {
          fsp.rm(artifactEntry.dir, { recursive: true, force: true }).catch(() => {});
        }
      }
      fsp.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  async _prepareCsharpCompile({ langState, mainFile, artDir, workDir, flags }) {
    if (langState.key === 'mcs') {
      const bin = path.join(artDir, 'prog.exe');
      return {
        cmd: 'mcs',
        args: ['-nologo', ...flags, `-out:${bin}`, mainFile],
        artifact: bin,
      };
    }

    // dotnet SDK: copy pre-warmed project assets so builds are fast and offline
    const tplDir = await this.ensureDotnetTemplate(workDir);
    const projDir = path.join(workDir, 'csapp');
    await fsp.mkdir(projDir, { recursive: true });
    for (const file of await fsp.readdir(tplDir)) {
      if (file === 'Program.cs' || file === 'bin') continue;
      const src = path.join(tplDir, file);
      const dst = path.join(projDir, file);
      await fsp.cp(src, dst, { recursive: true });
    }
    await fsp.copyFile(mainFile, path.join(projDir, 'Program.cs'));

    const dll = path.join(artDir, 'App.dll');
    return {
      cmd: 'dotnet',
      args: ['build', projDir, '--no-restore', '--nologo', '-c', 'Debug', '-o', artDir, '--verbosity', 'quiet'],
      cwd: projDir,
      artifact: dll,
    };
  }

  async _runSql({ langDef, langState, workDir, mainFile, testCases, matchMode, timeoutMs, memoryMb }) {
    let res;
    if (langState.key === 'sqlite3') {
      const sqlText = await fsp.readFile(mainFile, 'utf8');
      res = await this.spawnSandboxed({
        cmd: langState.cmd,
        args: ['-bail', '-batch', '-header', '-column', ':memory:'],
        cwd: workDir,
        stdin: sqlText,
        timeoutMs,
        memoryMb,
        memoryMode: 'strict',
      });
    } else {
      const runnerFile = path.join(workDir, '_sql_runner.py');
      await fsp.writeFile(runnerFile, PY_SQLITE_RUNNER, 'utf8');
      res = await this.spawnSandboxed({
        cmd: langState.cmd,
        args: ['-u', '-I', '-B', runnerFile, mainFile],
        cwd: workDir,
        timeoutMs,
        memoryMb,
        memoryMode: 'strict',
      });
    }
    if (res.timedOut) this.stats.timeouts_total++;
    const status = res.timedOut ? 'timeout' : res.exitCode === 0 ? 'ok' : 'runtime_error';

    if (Array.isArray(testCases) && testCases.length > 0) {
      const tc = testCases[0];
      const expected = String(tc.expected_output ?? '');
      const hidden = Boolean(tc.hidden);
      const passed = status === 'ok' && compareOutput(res.stdout, expected, matchMode);
      return {
        ok: true,
        language: langDef.id,
        version: langState.version,
        backend: this.backend,
        status: passed ? 'accepted' : status === 'timeout' ? 'timeout' : 'wrong_answer',
        passed: passed ? 1 : 0,
        total: 1,
        score: passed ? 100 : 0,
        results: [
          {
            index: 0,
            passed,
            hidden,
            status: passed ? 'accepted' : status === 'timeout' ? 'timeout' : status !== 'ok' ? status : 'wrong_answer',
            exit_code: res.exitCode,
            run_time_ms: res.durationMs,
            ...(hidden ? {} : { expected_output: expected, actual_output: res.stdout, stderr: res.stderr }),
          },
        ],
        compile_time_ms: 0,
        run_time_ms: res.durationMs,
        compile_cache_hit: false,
      };
    }

    return {
      ok: status === 'ok',
      language: langDef.id,
      version: langState.version,
      backend: this.backend,
      status,
      stdout: res.stdout,
      stderr: res.stderr,
      exit_code: res.exitCode,
      compile_time_ms: 0,
      run_time_ms: res.durationMs,
      compile_cache_hit: false,
      truncated: res.truncated,
    };
  }

  getStats() {
    return {
      backend: this.backend,
      security_level: this.securityLevel,
      ...this.stats,
      result_cache: this.resultCache.stats(),
      binary_cache: this.binaryCache.stats(),
      single_flight: this.singleFlight.stats(),
    };
  }
}

module.exports = { SandboxExecutor, sanitizeRelativeFilename };
