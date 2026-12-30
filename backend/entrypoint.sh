#!/bin/sh
set -e

if [ -n "${DATABASE_URL:-}" ]; then
  case "$DATABASE_URL" in
    postgres://*|postgresql://*)
      echo "Waiting for PostgreSQL..."
      python - <<'PY'
import os, socket, sys, time
from urllib.parse import urlparse

parsed = urlparse(os.environ["DATABASE_URL"])
host = parsed.hostname or "postgres"
port = parsed.port or 5432
deadline = time.time() + int(os.environ.get("DB_WAIT_SECONDS", "60"))

while time.time() < deadline:
    try:
        with socket.create_connection((host, port), timeout=2):
            print(f"PostgreSQL reachable at {host}:{port}")
            sys.exit(0)
    except OSError:
        time.sleep(1)

print(f"Timed out waiting for PostgreSQL at {host}:{port}", file=sys.stderr)
sys.exit(1)
PY
      ;;
  esac
fi

if [ "${RUN_MIGRATIONS:-0}" = "1" ]; then
  echo "Applying database migrations..."
  python manage.py migrate --noinput
fi

if [ "${RUN_COLLECTSTATIC:-0}" = "1" ]; then
  echo "Collecting static files..."
  python manage.py collectstatic --noinput
fi

exec "$@"
