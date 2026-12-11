#!/usr/bin/env bash
set -euo pipefail
docker build -f Dockerfile.staging -t academia-staging:test .
password="$(openssl rand -hex 20)"
export STAGING_HTPASSWD="$(docker run --rm -i --user root --entrypoint sh academia-staging:test -c 'apk add --no-cache apache2-utils >/dev/null && htpasswd -niB -C 10 qa' <<< "$password")"
docker run -d --name academia-staging-test --tmpfs /data:rw,uid=1000,gid=1000 \
  -p 127.0.0.1:8081:8080 -e STAGING_HTPASSWD academia-staging:test
cleanup() { docker logs academia-staging-test; docker rm -f academia-staging-test; }
trap cleanup EXIT
url=http://127.0.0.1:8081
curl -fsS --retry 15 --retry-delay 1 --retry-all-errors "$url/healthz"
test "$(curl -sS -o /dev/null -w '%{http_code}' "$url/")" = 401
test "$(curl -sS -o /dev/null -w '%{http_code}' "$url/api/v1/reviews")" = 401
curl -fsS -u "qa:$password" "$url/about.html" -o /dev/null
curl -fsS -u "qa:$password" "$url/api/v1/reviews" | grep -F '{"reviews":[]}'
