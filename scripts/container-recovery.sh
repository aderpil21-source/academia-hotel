#!/usr/bin/env bash
set -euo pipefail

container=$(docker compose ps -q site)
before=$(docker inspect --format '{{.RestartCount}}' "$container")
# Let Docker activate the restart policy before simulating a process exit.
started=$(docker inspect --format '{{.State.StartedAt}}' "$container")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
if ((age < 11)); then
  sleep "$((11 - age))"
fi
docker compose exec -T site nginx -s stop

for attempt in {1..30}; do
  current=$(docker inspect --format '{{.RestartCount}}' "$container")
  if ((current > before)) && curl --fail --silent --max-time 2 http://127.0.0.1:8080/healthz; then
    echo "Restart policy recovered the original container"
    exit 0
  fi
  sleep 1
done

echo "Container did not recover after Nginx stopped" >&2
exit 1
