#!/usr/bin/env sh
# Writes a production .env with fresh random secrets (Part 1 Step 3 of the security hardening).
#   ./scripts/generate-prod-env.sh            # refuses to overwrite an existing .env
#   ./scripts/generate-prod-env.sh --force    # replace it
# The file is created with mode 600 and is git-ignored. Never commit it.
set -eu
cd "$(dirname "$0")/.."
if [ -f .env ] && [ "${1:-}" != "--force" ]; then
  echo "A .env already exists. Re-run with --force to replace it." >&2
  exit 1
fi
command -v openssl >/dev/null || { echo "openssl is required" >&2; exit 1; }

DB_PASSWORD=$(openssl rand -hex 16)   # 32 hex characters
ADMIN_KEY=$(openssl rand -hex 32)     # 64 hex characters

umask 077
cat > .env <<ENV
NODE_ENV=production
POSTGRES_USER=prod_re_admin
POSTGRES_PASSWORD=${DB_PASSWORD}
POSTGRES_DB=real_estate_prod
POSTGRES_PORT=5432
DATABASE_URL=postgres://prod_re_admin:${DB_PASSWORD}@db:5432/real_estate_prod

PORT=5000
CLIENT_PORT=3000
WEB_PORT=8080
# Origin allowed by the API's CORS policy. Change to https://yourdomain.com when deploying.
FRONTEND_URL=http://localhost:8080

REDIS_URL=redis://redis:6379
RESO_API_BASE_URL=http://mock-reso:4000/reso
ADMIN_API_KEY=${ADMIN_KEY}
ENV
chmod 600 .env
echo "Wrote .env with new random secrets (mode 600)."
echo "If the database volume already exists, recreate it so the new user/password apply:"
echo "  docker compose -f docker-compose.prod.yml down -v && docker compose -f docker-compose.prod.yml up --build -d"
