#!/usr/bin/env sh
# Day 5: verify health and networking across all three layers.
# Usage: ./scripts/verify.sh   (run from the repo root after `docker compose up -d`)
set -u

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
  "docker compose exec -T db sh -c 'psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -tAc \"SELECT COUNT(*) FROM properties\"' | grep -q '^3$'"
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

echo
if [ $fail -eq 0 ]; then echo "All checks passed."; else echo "Some checks failed. See: docker compose logs"; fi
exit $fail
