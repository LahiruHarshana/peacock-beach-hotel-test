#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PID_FILE="$ROOT/.mongodb-rs-test/mongod.pid"
if [[ ! -f "$PID_FILE" ]]; then
  echo "No PID file — replica-set test instance may not be running."
  exit 0
fi
PID="$(cat "$PID_FILE")"
if kill -0 "$PID" 2>/dev/null; then
  mongosh --port 27018 --quiet --eval 'db.adminCommand({shutdown:1})' 2>/dev/null || kill "$PID"
  echo "Stopped MongoDB test replica set (PID $PID)."
else
  echo "Process $PID not running."
fi
rm -f "$PID_FILE"