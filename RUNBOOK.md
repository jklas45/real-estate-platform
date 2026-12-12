# Production Operations Runbook

For the on-call engineer running the live stack: PostgreSQL 16, Redis 7, the MLS sync worker, the Express API and unprivileged NGINX, all on one Ubuntu 24.04 server with Docker Compose. Every command in sections 2–5 was run against the production stack on 2026-12-11. The output is in `evidence/go-to-market/`.

Replace `<SERVER_IP>` with the server's public IP or domain. Run commands from the repository folder on the server.

## 0. First-time deployment (Ubuntu 24.04 VM)

```bash
# 1. Install Docker Engine and the Compose plugin
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER && newgrp docker

# 2. Clone the repository
git clone https://github.com/jklas45/real-estate-platform.git
cd real-estate-platform

# 3. Create the production .env with fresh random secrets (never copy .env.example: its values are public dev defaults)
./scripts/generate-prod-env.sh
sed -i 's|^FRONTEND_URL=.*|FRONTEND_URL=http://<SERVER_IP>|; s|^WEB_PORT=.*|WEB_PORT=80|' .env

# 4. Firewall: SSH and web only. PostgreSQL, Redis and the API port are never published.
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw --force enable

# 5. Boot the production stack and wait until every service reports healthy
docker compose -f docker-compose.prod.yml up --build -d --wait
```

Then open `http://<SERVER_IP>`. Keep `.env` on the server only: it's git-ignored and created with mode 600. Store a copy of its secrets in your password manager.

> **HTTPS:** before real users arrive, put TLS in front (for example Caddy or certbot on the host, proxying to port 80), set `FRONTEND_URL=https://<domain>`, and redirect HTTP to HTTPS. The API already sends HSTS headers.

## 1. Live service endpoints

| What | URL | Reachable from |
|---|---|---|
| Frontend web app | `http://<SERVER_IP>` (host port 80 → NGINX port 8080, which runs as non-root UID 101) | Internet |
| Backend REST API | `http://<SERVER_IP>/api/...` (same origin; NGINX proxies to the API) | Internet |
| Health check | `http://<SERVER_IP>/health` → `{"status":"healthy","database":"connected"}` | Internet |
| API direct and admin routes | `http://127.0.0.1:5000` | **The server only** (SSH in first) |
| PostgreSQL / Redis | Docker network only | Never published |

Check everything at once: `docker compose -f docker-compose.prod.yml ps` (all services should show `healthy`).

## 2. Standard deployment and updates

Deploy only commits that are on `main`, which means CI (`build-and-audit` and the other checks) has passed.

```bash
git fetch origin && git checkout main && git pull origin main
docker compose -f docker-compose.prod.yml up --build -d --wait
curl -fsS http://localhost/health && docker compose -f docker-compose.prod.yml ps
```

Compose only recreates the containers whose image or config changed; the database and Redis keep running. Expect a few seconds of API restart. Tag each production release so rollbacks are easy: `git tag -a prod-$(date +%F-%H%M) -m "deployed" && git push --tags`.

## 3. MLS data sync

The API's worker syncs from the RESO Web API (`RESO_API_BASE_URL`) **every 15 minutes** (`SYNC_INTERVAL_MINUTES`; `0` disables it). A failed sync retries after 2 s and 4 s, then waits in Redis's failed queue. A sync never deletes listings.

**Trigger a sync now:**

```bash
curl -X POST http://127.0.0.1:5000/api/admin/trigger-sync \
  -H "x-admin-api-key: $(grep '^ADMIN_API_KEY=' .env | cut -d= -f2)"
# → {"jobId":"3","status":"queued"}   (limited to 5 calls per hour per IP)
docker compose -f docker-compose.prod.yml logs --since 1m api | grep mls-sync
```

**Inspect failed syncs:**

```bash
docker exec real_estate_redis_prod redis-cli ZCARD bull:mls-sync-queue:failed
docker exec real_estate_redis_prod redis-cli HMGET bull:mls-sync-queue:<JOB_ID> atm failedReason
```

## 4. Database backup and disaster recovery

**Create a timestamped backup.** `--clean --if-exists` makes the file restorable over a live database:

```bash
mkdir -p backups
docker exec real_estate_postgres_prod pg_dump -U prod_re_admin --clean --if-exists real_estate_prod \
  > backups/backup_$(date +%F_%H%M).sql
```

Copy backups off the server (for example `scp` or object storage). A backup that lives only on the VM dies with the VM. A daily backup at 03:15 via `crontab -e`:

```cron
15 3 * * * cd /home/ubuntu/real-estate-platform && docker exec real_estate_postgres_prod pg_dump -U prod_re_admin --clean --if-exists real_estate_prod | gzip > backups/backup_$(date +\%F).sql.gz
```

**Restore a backup.** It runs in one transaction and stops on the first error, so a bad file changes nothing:

```bash
cat backups/backup_YYYY-MM-DD_HHMM.sql | docker exec -i real_estate_postgres_prod \
  psql -U prod_re_admin -d real_estate_prod -v ON_ERROR_STOP=1 --single-transaction
# gzip file: gunzip -c backups/backup_YYYY-MM-DD.sql.gz | docker exec -i ... (same psql command)
```

**Verify:** `docker exec real_estate_postgres_prod psql -U prod_re_admin -d real_estate_prod -c "SELECT count(*) FROM properties"`, then load the site.

> A plain `pg_dump` without `--clean` can't be restored over the live database ("relation already exists", "duplicate key"). This was tested.

## 5. Emergency rollback

If a bad deployment reaches production:

```bash
git log -n 5 --oneline                                  # 1. find the last known good commit (or: git tag -l 'prod-*')
git checkout <GOOD_COMMIT_HASH>                         # 2. switch the code to it (detached HEAD is expected)
docker compose -f docker-compose.prod.yml up --build -d --wait   # 3. rebuild and restart
curl -fsS http://localhost/health                      # 4. confirm it's healthy
```

When the fix is merged, roll forward with section 2. Start with `git checkout main`, since `git pull` doesn't work from a detached HEAD.

- **Data:** rolling back code doesn't roll back data. If the bad release damaged data, restore the last good backup (section 4).
- **Schema:** `server/db/init.sql` only runs on an empty volume. Schema changes need a migration, and rolling back past one needs the matching down-migration or a restore.
- **Sync schedule:** the 15-minute schedule is stored in Redis and survives rollbacks. Older versions process those jobs normally.

## 6. Quick troubleshooting

| Symptom | Check | Fix |
|---|---|---|
| Site shows "Service Temporarily Unavailable" | `docker compose -f docker-compose.prod.yml ps`, `... logs db api` | `docker compose -f docker-compose.prod.yml start db` (or `up -d`); users press **Retry Connection** |
| `/health` returns 503 | API up, database not reachable | as above; check disk space with `df -h` |
| Users get "Too many searches…" (HTTP 429) | API logs; 100 requests / 15 min / IP is the public limit | Wait out the window; restarting the API resets counters |
| Listings not updating | `... logs api \| grep mls-sync`; failed queue (section 3) | Fix `RESO_API_BASE_URL` or the token in `.env`, then `up -d api` and trigger a sync |
| `SECURITY WARNING` in API logs at startup | `.env` uses development defaults | `./scripts/generate-prod-env.sh --force`, then change the DB password (below) |

**Rotating the database password** (the volume keeps the old one): `docker exec -it real_estate_postgres_prod psql -U prod_re_admin -d real_estate_prod -c "ALTER USER prod_re_admin PASSWORD '<new>'"`. Update `POSTGRES_PASSWORD` and `DATABASE_URL` in `.env`, then `docker compose -f docker-compose.prod.yml up -d api`.
