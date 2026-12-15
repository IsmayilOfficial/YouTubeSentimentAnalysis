#!/usr/bin/env bash
set -Eeuo pipefail

uvicorn youtube_insight.api:app --app-dir /app/backend --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!

shutdown() {
  kill "$BACKEND_PID" "${WEB_PID:-}" 2>/dev/null || true
}
trap shutdown EXIT INT TERM

# Wait for FastAPI before accepting browser traffic.
for attempt in $(seq 1 40); do
  if curl --fail --silent http://127.0.0.1:8000/health >/dev/null; then
    break
  fi
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "FastAPI exited before becoming healthy." >&2
    wait "$BACKEND_PID"
  fi
  sleep 1
done
curl --fail --silent http://127.0.0.1:8000/health >/dev/null

npm start &
WEB_PID=$!
set +e
wait -n "$BACKEND_PID" "$WEB_PID"
STATUS=$?
set -e
exit "$STATUS"
