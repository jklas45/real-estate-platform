#!/usr/bin/env sh
# Verify health and networking across all services (db, redis, mock RESO, api, client).
# Usage: ./scripts/verify.sh   (run from the repo root after `docker compose up -d`)
set -u

[ -f .env ] && ADMIN_API_KEY="${ADMIN_API_KEY:-$(grep '^ADMIN_API_KEY=' .env | cut -d= -f2-)}"
API="http://localhost:${PORT:-5000}"
CLIENT="http://localhost:${CLIENT_PORT:-3000}"
fail=0

check() { # name, command
  if sh -c "$2" >/dev/null 2>&1; then
    echo "PASS  $1"
  else
    echo "FAIL  $1"; fail=1
  fi
}

echo "Waiting for containers to report healthy (up to 90s)..."
i=0
while [ $i -lt 30 ]; do
  unhealthy=$(docker compose ps --format '{{.Name}} {{.Health}}' | grep -vc ' healthy$')
  [ "$unhealthy" -eq 0 ] && break
  sleep 3; i=$((i + 1))
done
docker compose ps

echo
check "db: pg_isready inside container" \
  "docker compose exec -T db sh -c 'pg_isready -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\"'"
check "db: seed rows present" \
  "docker compose exec -T db sh -c 'psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -tAc \"SELECT COUNT(*) FROM properties\"' | grep -qE '^[34]$'"
check "host -> api: GET /health is healthy" \
  "curl -fsS $API/health | grep -q '\"status\":\"healthy\"'"
check "host -> api: GET /api/properties returns seed data" \
  "curl -fsS $API/api/properties | grep -q 'Mid-Century Modern Villa'"
check "host -> api: GET /api/properties?propertyType=condo filters" \
  "curl -fsS '$API/api/properties?propertyType=condo' | grep -q 'Downtown High-Rise Loft'"
check "host -> api: invalid minPrice is rejected with 400" \
  "[ \"\$(curl -s -o /dev/null -w '%{http_code}' '$API/api/properties?minPrice=abc')\" = 400 ]"
check "host -> api: GET /api/sponsors" \
  "curl -fsS $API/api/sponsors | grep -q 'Pacific Coast Mortgage'"
check "api -> db over platform-net (service name 'db')" \
  "docker compose exec -T api node -e \"require('net').connect(5432,'db').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))\""
check "client -> api over platform-net (service name 'api')" \
  "docker compose exec -T client wget -qO- http://api:${PORT:-5000}/health"
check "host -> client: Vite dev server serves index.html" \
  "curl -fsS $CLIENT/ | grep -q '<div id=\"root\">'"
check "api: helmet headers set, X-Powered-By hidden" \
  "h=\$(curl -sI $API/api/properties); echo \"\$h\" | grep -qi '^x-content-type-options: nosniff' && ! echo \"\$h\" | grep -qi '^x-powered-by'"
check "api: CORS allows the frontend origin and refuses others" \
  "curl -sI -H 'Origin: $CLIENT' $API/api/properties | grep -qi '^access-control-allow-origin: $CLIENT' && ! curl -sI -H 'Origin: https://evil-hacker-site.com' $API/api/properties | grep -qi '^access-control-allow-origin'"
check "redis: responds to PING" \
  "docker compose exec -T redis redis-cli ping | grep -q PONG"
check "api: POST /api/admin/trigger-sync without a key is rejected (401)" \
  "[ \"\$(curl -s -o /dev/null -w '%{http_code}' -X POST $API/api/admin/trigger-sync)\" = 401 ]"
check "api -> redis -> mock RESO -> db: MLS sync job adds listing prop-104" \
  "curl -fsS -X POST $API/api/admin/trigger-sync -H 'x-admin-api-key: $ADMIN_API_KEY' | grep -q queued && sleep 4 && curl -fsS $API/api/properties | grep -q 'Silver Lake Townhome'"

echo
if [ $fail -eq 0 ]; then echo "All checks passed."; else echo "Some checks failed. See: docker compose logs"; fi
exit $fail
