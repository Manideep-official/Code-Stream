#!/usr/bin/env bash
# =============================================================================
# CompileBox Hardened Linux Micro-Sandbox Wrapper
# Executes a single student command inside strict namespace + resource limits
# in ~10-30ms without spawning a heavy Docker container per request.
#
# Usage:
#   sandbox-exec.sh <backend> <workdir> <cpu_sec> <mem_mb> <mem_mode> <max_pids> <max_fsize_kb> -- <cmd> [args...]
#
# Backends:
#   bwrap   - bubblewrap (PID/IPC/UTS/net/mount namespaces, read-only root, no network)
#   rlimit  - prlimit/ulimit fallback (containers without user namespaces)
# =============================================================================
set -euo pipefail

BACKEND="${1:-rlimit}"
WORKDIR="${2:?workdir required}"
CPU_SEC="${3:-5}"
MEM_MB="${4:-256}"
MEM_MODE="${5:-strict}"
MAX_PIDS="${6:-64}"
MAX_FSIZE_KB="${7:-10240}"
shift 7

if [[ "${1:-}" == "--" ]]; then
  shift
fi

if [[ $# -lt 1 ]]; then
  echo "sandbox-exec: missing command" >&2
  exit 2
fi

MEM_BYTES=$(( MEM_MB * 1024 * 1024 ))
FSIZE_BYTES=$(( MAX_FSIZE_KB * 1024 ))

if [[ "$BACKEND" == "bwrap" ]] && command -v bwrap >/dev/null 2>&1; then
  BWRAP_ARGS=(
    --unshare-all
    --die-with-parent
    --new-session
    --clearenv
    --setenv PATH "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
    --setenv LANG "C.UTF-8"
    --setenv LC_ALL "C.UTF-8"
    --setenv HOME "/work"
    --setenv TMPDIR "/work"
    --setenv TEMP "/work"
    --setenv TMP "/work"
    --setenv PYTHONDONTWRITEBYTECODE "1"
    --setenv PYTHONIOENCODING "utf-8"
    --setenv GOMAXPROCS "1"
    --setenv DOTNET_CLI_TELEMETRY_OPTOUT "1"
    --setenv DOTNET_NOLOGO "1"
    --dev /dev
    --proc /proc
    --tmpfs /tmp
    --bind "$WORKDIR" /work
    --chdir /work
  )

  # Mount system runtime directories read-only (preserving merged-/usr symlinks)
  for dir in /usr /bin /sbin /lib /lib64 /etc/alternatives /etc/ssl /etc/ld.so.cache /opt; do
    if [[ -L "$dir" ]]; then
      BWRAP_ARGS+=(--symlink "$(readlink "$dir")" "$dir")
    elif [[ -e "$dir" ]]; then
      BWRAP_ARGS+=(--ro-bind "$dir" "$dir")
    fi
  done

  # Forward safe runtime env vars if present
  for var in GOCACHE GOPATH RUSTUP_HOME CARGO_HOME DOTNET_ROOT NUGET_PACKAGES; do
    if [[ -n "${!var:-}" ]]; then
      BWRAP_ARGS+=(--setenv "$var" "${!var}")
    fi
  done

  # Apply per-run rlimits INSIDE the isolated namespace (so host/other-student PIDs don't interfere!)
  exec bwrap "${BWRAP_ARGS[@]}" -- bash -c '
    ulimit -t "$1" 2>/dev/null || true
    ulimit -f "$2" 2>/dev/null || true
    ulimit -n 256 2>/dev/null || true
    ulimit -c 0 2>/dev/null || true
    if [[ "$3" == "strict" ]]; then
      ulimit -v "$4" 2>/dev/null || true
    fi
    shift 4
    exec "$@"
  ' _ "$CPU_SEC" "$(( MAX_FSIZE_KB * 2 ))" "$MEM_MODE" "$(( MEM_MB * 1024 ))" "$@"
fi

# Fallback: rlimit in isolated working directory (rely on container pids_limit for nproc
# so concurrent students sharing the unprivileged sandbox UID never starve each other)
cd "$WORKDIR"
ulimit -t "$CPU_SEC" 2>/dev/null || true
ulimit -f "$(( MAX_FSIZE_KB * 2 ))" 2>/dev/null || true
ulimit -n 256 2>/dev/null || true
ulimit -c 0 2>/dev/null || true
if [[ "$MEM_MODE" == "strict" ]]; then
  ulimit -v "$(( MEM_MB * 1024 ))" 2>/dev/null || true
fi
if command -v prlimit >/dev/null 2>&1 && [[ "$MEM_MODE" == "strict" ]]; then
  exec prlimit --cpu="$CPU_SEC" --as="$MEM_BYTES" --fsize="$FSIZE_BYTES" --nofile=256 --core=0 -- "$@"
fi
exec "$@"
