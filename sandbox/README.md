# CompileBox Sandbox API

Ultra-lightweight, zero-dependency, high-concurrency, unified multi-language code execution sandbox designed for coding education platforms (React + Django) serving thousands of concurrent students.

## Why It Scales on Low Resources

- **Zero npm runtime dependencies** — pure Node.js built-ins (~40 MB RAM idle, <100 ms startup).
- **Single unified sandbox** — no Docker-container-per-student bottleneck (300–1500 ms saved per run). Uses `bubblewrap` namespaces (`--unshare-all`, read-only root, no network) + `prlimit`/`ulimit` on Linux, and hardened restricted subprocesses on Windows/macOS dev machines.
- **LRU + TTL result cache (SHA-256)** — in live classes where hundreds of students run identical starter/example code, 1 execution serves all others in `<1 ms`.
- **Single-flight request coalescing** — if 500 students click **Run** on the exact same snippet in the same millisecond on a cold cache, only **1** execution runs and all 500 receive its result.
- **Compiled binary cache** — C, C++, Rust, Java, Go, C#, Kotlin, etc. skip recompilation when students re-run with different `stdin` or test cases.
- **Bounded concurrency queue & backpressure** — caps parallel executions, rejects overflow cleanly with `503` + `Retry-After` (never OOM-crashes the server).
- **Per-client rate limiting & API key / HMAC auth** — built-in token bucket limiter, constant-time API key check, optional HMAC-SHA256 body signature, scrubbed env vars, strict stdout/stderr/source/file/PID/timeout limits.
- **HTTP keep-alive + gzip** — ready to sit behind Nginx for horizontal scaling.

## Quick Start (Local)

```bash
npm start
# Server listens on http://0.0.0.0:8080
# Pure JSON API:   http://localhost:8080/
# Light test page: http://localhost:8080/test   (or open test.html directly)
```

Run automated tests and benchmark:

```bash
npm test
node scripts/loadtest.js --url http://localhost:8080 --lang python --requests 500 --concurrency 100
```

## Production Deployment (Linux Server / Docker)

```bash
cp .env.example .env
# Edit .env: set API_KEYS=strong-secret-key and CORS_ORIGINS=https://your-app.com
docker compose up -d --build
# Scale horizontally across multiple replicas behind Nginx:
docker compose up -d --scale sandbox=4
```

- `Dockerfile.slim`: compact core image with Python, JS, TS, C, C++, Java, Go, Rust, SQL, PHP, Ruby, Lua, Perl, AWK.
- `Dockerfile`: full image adding Clang, NASM, Pascal, Fortran, R, Groovy, Haskell, OCaml, Elixir, Erlang, Prolog, Common Lisp, Tcl.

## API Endpoints

Every language class dashboard links directly to its own URL:

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/` | JSON API index & stats |
| `GET` | `/api/v1/health` | Health check, backend, queue, cache, memory |
| `GET` | `/api/v1/metrics` | Prometheus metrics (`?format=json` supported) |
| `GET` | `/api/v1/languages` | List all 39 configured languages (`?available=true`, `?category=`, `?search=`) |
| `GET` | `/api/v1/languages/:lang` | Single language detail, aliases, starter code, limits |
| `POST` | `/api/v1/run/:lang` | **Dedicated per-language endpoint** (e.g. `/api/v1/run/python`, `/api/v1/run/cpp`) |
| `POST` | `/api/v1/execute` | Unified endpoint (`language` in JSON body) |
| `POST` | `/api/v1/batch` | Run up to 20 submissions in one request |
| `GET` | `/api/v1/jobs/:id` | Poll result when submitted with `"async": true` |
| `GET` | `/test` | Single lightweight self-contained HTML test harness |

### Request Body (`POST /api/v1/run/python`)

```json
{
  "code": "a, b = map(int, input().split())\nprint(a + b)",
  "stdin": "3 7",
  "timeout_ms": 3000,
  "memory_mb": 256,
  "no_cache": false,
  "async": false,
  "files": [{ "name": "helper.py", "content": "X = 1" }],
  "test_cases": [
    { "input": "2 3", "expected_output": "5", "hidden": false },
    { "input": "10 20", "expected_output": "30", "hidden": true }
  ],
  "match_mode": "trimmed"
}
```

### Supported Languages (39 in registry)

`python`, `javascript`, `typescript`, `c`, `cpp`, `java`, `csharp`, `go`, `rust`, `sql`, `ruby`, `php`, `perl`, `lua`, `bash`, `powershell`, `r`, `kotlin`, `swift`, `scala`, `dart`, `julia`, `haskell`, `elixir`, `erlang`, `clojure`, `fsharp`, `ocaml`, `zig`, `nim`, `groovy`, `awk`, `tcl`, `pascal`, `fortran`, `objc`, `asm`, `prolog`, `lisp` — plus aliases (`py`, `js`, `ts`, `c++`, `cs`, `rs`, `golang`, `sqlite`, `sh`, `kt`, etc.).

## Integration Guides

- [Django Integration Guide](docs/DJANGO_INTEGRATION.md)
- [React Integration Guide](docs/REACT_INTEGRATION.md)

## Security Notes

- In production Linux servers, run behind `API_KEYS` (and optionally `HMAC_SECRET`) via Django proxy so untrusted browsers don't hit the sandbox anonymously.
- Enable user namespaces on the host so `SANDBOX_BACKEND=auto` activates `bwrap` (`--unshare-all`, no network, read-only root, ephemeral tmpfs).
- Student code runs with scrubbed environment variables — never exposes server secrets.
