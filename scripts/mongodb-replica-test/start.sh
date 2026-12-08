#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DATA_DIR="$ROOT/.mongodb-rs-test/data"
PID_FILE="$ROOT/.mongodb-rs-test/mongod.pid"
PORT=27018
mkdir -p "$DATA_DIR" "$ROOT/.mongodb-rs-test"
if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "MongoDB replica-set test instance already running (PID $(cat "$PID_FILE"))."
  exit 0
fi
mongod --port "$PORT" --dbpath "$DATA_DIR" --replSet rs0 --bind_ip 127.0.0.1 --pidfilepath "$PID_FILE" --fork --logpath "$ROOT/.mongodb-rs-test/mongod.log"
sleep 2
mongosh --port "$PORT" --quiet --eval '
try { rs.status().ok } catch (e) {
  rs.initiate({_id:"rs0", members:[{_id:0, host:"127.0.0.1:'"$PORT"'"}]});
}
'
echo "Replica set listening on 127.0.0.1:$PORT (rs0)"
echo "MONGODB_URI_TEST=mongodb://127.0.0.1:$PORT/?replicaSet=rs0"