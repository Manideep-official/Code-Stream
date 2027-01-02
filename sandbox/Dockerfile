# =============================================================================
# CompileBox Unified Multi-Language Sandbox (Full Image)
# Debian Bookworm Slim + bubblewrap + prlimit + 25+ coding language runtimes
# Zero npm runtime dependencies!
# =============================================================================
FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    SANDBOX_BACKEND=auto \
    SANDBOX_TMP_DIR=/sandbox_tmp \
    GOCACHE=/tmp/go-cache \
    PYTHONDONTWRITEBYTECODE=1 \
    DOTNET_CLI_TELEMETRY_OPTOUT=1 \
    DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1

# Core sandbox tools + compilers & interpreters (ordered for small layers)
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates \
      curl \
      bubblewrap \
      util-linux \
      bash \
      # Systems & native
      gcc \
      g++ \
      clang \
      nasm \
      binutils \
      fp-compiler \
      gfortran \
      # Scripting & web
      python3 \
      nodejs \
      ruby \
      php-cli \
      perl \
      lua5.4 \
      gawk \
      tcl \
      # JVM
      default-jdk-headless \
      groovy \
      # Data & logic
      sqlite3 \
      r-base-core \
      swi-prolog-nox \
      sbcl \
      # Functional
      ghc \
      ocaml-nox \
      elixir \
      erlang-base \
      # Go & Rust
      golang-go \
      rustc \
      cargo \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /tmp/go-cache /sandbox_tmp \
    && chmod 1777 /tmp/go-cache

# Optional: uncomment to add .NET SDK (C# / F#), Dart, or Zig
# RUN apt-get update && apt-get install -y --no-install-recommends mono-mcs mono-runtime && rm -rf /var/lib/apt/lists/*

# Create unprivileged sandbox user
RUN groupadd -r sandbox && useradd -r -g sandbox -d /app -s /usr/sbin/nologin sandbox \
    && chown -R sandbox:sandbox /sandbox_tmp

WORKDIR /app
COPY package.json test.html ./
COPY src ./src
COPY scripts ./scripts
RUN chmod +x /app/scripts/sandbox-exec.sh && chown -R sandbox:sandbox /app

USER sandbox

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/api/v1/health || exit 1

CMD ["node", "src/server.js"]
