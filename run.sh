#!/usr/bin/env bash
# Dev runner: kills any already-running DealLens dev processes, then starts
# dev mode (server on :3000 with polling reload + web on :5173).
#
#   ./run.sh                          # admin allowlist defaults to ADMIN_EMAILS below
#   ADMIN_EMAILS=me@x.com ./run.sh    # override the allowlisted admins
#
# Sign-in is Google-only; admin = a Google login with an allowlisted email.
set -euo pipefail
cd "$(dirname "$0")"

ADMIN_EMAILS="${ADMIN_EMAILS:-yoseph.reuveni@gmail.com,yny.all@gmail.com}"

echo "stopping existing dev processes (if any)..."
# by port: app server, internal metrics, vite
fuser -k 3000/tcp 9464/tcp 5173/tcp 2>/dev/null || true
# by process: the nodemon watcher and any stray server it spawned
pkill -f 'nodemon -L -e ts,json' 2>/dev/null || true
pkill -f 'tsx src/index.ts' 2>/dev/null || true
sleep 1

echo "starting dev mode (admins: $ADMIN_EMAILS)..."
exec env ADMIN_EMAILS="$ADMIN_EMAILS" npm run dev
