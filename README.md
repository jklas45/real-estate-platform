# Real Estate Platform

Accessible property-search app: **PostgreSQL 16 + Express/TypeScript API + React/Vite/Tailwind client**, with an **MLS sync** (BullMQ + Redis, RESO Web API), fully containerized, built to WCAG 2.1 AA. It covers the 4-week plan (environment → component library → live search → audits, CI and production build). See [`EVIDENCE.md`](EVIDENCE.md) for results and screenshots.

## Quick start (development)

```bash
cp .env.example .env
docker compose up --build -d
./scripts/verify.sh          # 15 checks across db, redis, mock RESO, api and client
```

Open <http://localhost:3000>. Edits to `client/src` and `server/src` hot-reload inside the containers.

> **Changed `package.json`?** Rebuild and refresh the containers' `node_modules` volumes: `docker compose up --build -d -V`.

## Production

```bash
docker compose -f docker-compose.prod.yml up --build -d     # http://localhost:8080
```

Generate production secrets first: `./scripts/generate-prod-env.sh`. Multi-stage, non-root images. Unprivileged nginx serves the built app and proxies `/api` and `/health` to the API on the same origin, with security headers. Only port 8080 is public.

## MLS sync

The API runs a BullMQ worker (queue `mls-sync-queue`, Redis) that imports listings from a RESO Web API (`RESO_API_BASE_URL`; a mock RESO API is bundled) every 15 minutes (`SYNC_INTERVAL_MINUTES`, `0` disables) and on demand. Jobs retry 3 times with exponential backoff (2 s, 4 s), and failed jobs stay in Redis for inspection. A sync only inserts or updates listings, never deletes them.

```bash
# Trigger a sync (production: the admin API listens on 127.0.0.1:5000 only, and nginx refuses /api/admin/)
curl -X POST http://localhost:5000/api/admin/trigger-sync -H "x-admin-api-key: $ADMIN_API_KEY"
```

Set a long random `ADMIN_API_KEY` outside development. The endpoint returns 503 when the key isn't set.

## Security

- **Secrets:** `.env` is git-ignored and was never committed. `.env.example` holds development defaults only. For production run `./scripts/generate-prod-env.sh` (random DB password and admin key, mode 600). The API warns at startup if production uses the dev defaults.
- **API:** helmet headers, strict CORS allowlist (`FRONTEND_URL`), 10 kb JSON bodies, rate limits (100 req / 15 min per IP on `/api`, 5 / hour on admin actions; `RATE_LIMIT_PUBLIC_MAX` / `RATE_LIMIT_STRICT_MAX` override), validated query parameters, 50-row cap.
- **Containers:** the API runs as `node`, nginx as unprivileged `nginx` (UID 101). PostgreSQL and Redis aren't published; the API listens on `127.0.0.1:5000` only.

See `EVIDENCE.md` → "Security Hardening" for the verification results.

## Tests, lint, audits

```bash
cd client && npm test        # 65 tests: Jest + React Testing Library + jest-axe
cd server && npm test        # 63 tests: Jest + supertest (DB, Redis and fetch mocked)
npm run lint                 # in client/ or server/ (client uses eslint-plugin-jsx-a11y strict)

# Lighthouse + @axe-core/cli inside Docker, against the production build.
# Fails if accessibility < 100, best practices < 95, SEO < 90 or performance < 80.
docker compose -f docker-compose.prod.yml -f docker-compose.audit.yml up --build -d web
docker compose -f docker-compose.prod.yml -f docker-compose.audit.yml run --rm audit
# Reports: audit/reports/*.html

# Playwright + axe-core gate (needs a running stack on :8080; CHROME_PATH=... to use an installed Chrome)
cd client && npm run test:a11y

# Optional: axe-core across 8 interactive states (favorite pressed, error alert, mobile and more)
AXE_JS=path/to/axe.min.js python3 audit/axe_states.py http://localhost:8080 audit/reports
```

CI (`.github/workflows/ci.yml`) runs all of this on every pull request into `main`. The `build-and-audit` job is the accessibility gate; see `docs/branch-protection.md` for making the checks required.

**Operations:** deploying, backups, restores, rollbacks and MLS syncs are in [`RUNBOOK.md`](RUNBOOK.md).

## Features

- **Search:** keyword (title, street, city, ZIP), price range and property type. Results update as you type (350 ms debounce). Filters are mirrored in the URL, so searches can be bookmarked and shared and work with Back and Forward.
- **Accessibility:** semantic landmarks and headings; a polite live region announces result counts; `<article>` cards with a stretched heading link and an independent favorite toggle (`aria-pressed`); explicit labels; described, programmatic errors; skip link; visible focus ring; 44 px targets; reflows at 320 px; respects reduced motion and forced colors.
- **Resilience:** loading skeletons (no layout shift), empty state, offline banner with automatic retry, "Service Temporarily Unavailable" alert with **Retry Connection** (focus is managed), 10 s request timeout, photo fallback for dead image links, and stale requests are cancelled. Verified by the chaos drills in `EVIDENCE.md`.
- **Favorites:** saved in `localStorage`, falling back to memory when storage is blocked, and synced across tabs.

## API

| Endpoint | Notes |
|---|---|
| `GET /health` | `200 {"status":"healthy","database":"connected"}`, or `503` |
| `GET /api/properties` | Optional `q` (≤100 chars), `minPrice`, `maxPrice` (non-negative integers, min ≤ max), `propertyType` (`all`, `single-family`, `condo`, `townhouse`). Bad input returns `400`. Parameterized SQL; LIKE wildcards are escaped. Sorted by price. |
| `GET /api/sponsors` | One sponsor, or `404` |
| `POST /api/admin/trigger-sync` | Header `x-admin-api-key`. Queues an MLS sync job: `202 {jobId}`; `401` bad key; `503` disabled or Redis down |

## Layout

```
real-estate-platform/
├── docker-compose.yml            # dev: db, redis, mock-reso, api, client (hot reload) + healthchecks
├── docker-compose.prod.yml       # production: db, redis, mock-reso, api, web (nginx)
├── docker-compose.audit.yml      # Lighthouse + axe-core runner (Docker)
├── .github/workflows/ci.yml      # lint, test, build, integration, audits
├── EVIDENCE.md                   # results, screenshots, review and sign-off record
├── RUNBOOK.md                    # production deploy, backup/restore, rollback
├── shared/types.ts               # API contract shared by client and server
├── mock-reso/                    # stand-in RESO Web API (+ /status/<code> for failure drills)
├── server/
│   ├── src/{index,app,db}.ts     # Express API
│   ├── src/ingestion/            # RESO client, upsert, BullMQ syncWorker
│   ├── tests/app.test.ts
│   └── db/init.sql               # schema + seed
├── client/
│   ├── src/App.tsx               # page: layout, search state, URL sync, live region
│   ├── src/components/           # PropertyCard, SponsorBanner, SearchFilters (+ tests)
│   ├── src/hooks/                # useDebouncedValue, useFavorites, useProperties, useOnlineStatus
│   ├── src/lib/                  # filter parsing/validation, formatting
│   └── nginx.conf                # production server config
├── audit/                        # Dockerfile, run-audits.sh, axe_states.py
├── docs/
│   ├── design-tokens.md          # palette with contrast ratios, focus, targets
│   ├── screen-reader-checklist.md
│   └── reviews/                  # Day 18 ChatGPT + Gemini review prompts
├── scripts/                      # verify.sh, review-bundle.sh, contrast-check.js
└── evidence/                     # week1/, week2-4/, drills/, security/, go-to-market/
```

## Day-to-day

```bash
docker compose logs -f api
docker compose down          # stop, keep data
docker compose down -v       # wipe the DB volume (init.sql re-runs on next up)
docker compose exec db psql -U postgres -d real_estate_db
```

## Changes from the original Part 2 tutorial

- Shared types are mounted at `/shared` and imported as `../../shared/types`, which resolves the same way inside the containers and on the host.
- Added the files the tutorial left out (tsconfig files, `index.html`, `main.tsx`, Tailwind/PostCSS config, `.dockerignore`, production Dockerfiles).
- Removed the obsolete compose `version:` key. Healthchecks on all three services; the client waits for a healthy API.
- `init.sql`: explicit column lists, CHECK constraints, indexes.
- API: split into `app.ts`/`db.ts` for testing; input validation; `503` when unhealthy; no leaked DB errors; graceful SIGTERM.
- The dev Dockerfiles fail the build if `npm install` silently fails (this happens behind TLS-inspecting proxies).
