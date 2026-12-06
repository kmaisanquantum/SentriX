#!/bin/sh
# Startup script: run migrations, then start the Next.js server.
# Migrations are best-effort — if they fail (e.g. DB briefly unreachable), we log the
# error and still start the server so the container stays up and /api/health can report
# the database issue instead of the whole container being killed by the orchestrator.
set -e

echo "[$(date -Iseconds)] Running Prisma migrations..."
if ./node_modules/.bin/prisma migrate deploy; then
  echo "[$(date -Iseconds)] Migrations applied successfully."
else
  echo "[$(date -Iseconds)] WARNING: Prisma migrate deploy failed. Starting server anyway so diagnostics are available." >&2
fi

echo "[$(date -Iseconds)] Starting Next.js server..."
exec node server.js
