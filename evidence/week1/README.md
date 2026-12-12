# Week 1 Evidence

Run on 2026-12-11 (PST) against the stack in this repo. Each terminal screenshot was rendered from the real command output, which is saved next to it as a `.txt` file with the same name. Browser screenshots come from headless Chromium.

| # | Screenshot | Proves | Milestone |
|---|---|---|---|
| 01 | `01-compose-up.png` | Images build; containers start in dependency order (db healthy, then api healthy, then client) | Days 1–2 |
| 02 | `02-compose-ps.png` | All three containers report `healthy` | Day 5 |
| 03 | `03-verify.png` | `scripts/verify.sh`: 10/10 checks pass, including container-to-container networking | Day 5 |
| 04 | `04-health.png` | `GET /health` returns `200 {"status":"healthy","database":"connected"}` | Step 7 |
| 05 | `05-properties.png` | Seed data served; `propertyType` filter works; response matches `shared/types.ts` | Days 3–4 |
| 06 | `06-validation.png` | Invalid query params are rejected with `400`; `GET /api/sponsors` returns `200` | Days 3–4 |
| 07 | `07-persistence.png` | An inserted row survives `docker compose down` / `up` (count 4) | Step 8 |
| 08 | `08-reset.png` | `docker compose down -v` wipes the volume; seed data reloads (count 3) | Step 8 |
| 09 | `09-browser-after-restart.png` | React client renders live DB data via the API, including the persisted row | Day 5 |
| 10 | `10-browser-seed-data.png` | Client after the reset shows only the 3 seed properties | Day 5 |

**Note on 01:** the test environment intercepts HTTPS with its own certificate, so images were built with a temporary override file (`/tmp/sandbox-override.yml`, not part of the repo). It runs the same steps as `Dockerfile.dev`, plus trust for that certificate. Every other command ran against the repo's `docker-compose.yml` unchanged. On a normal machine, a plain `docker compose up --build -d` is enough.
