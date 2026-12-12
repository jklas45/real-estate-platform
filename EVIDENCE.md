# EVIDENCE.md: Real Estate Platform (Weeks 1–4)

Evidence for each milestone in the 4-week plan. Everything below was run on **2026-12-11 (PST)**. Each terminal screenshot was rendered from real command output, and the raw output is saved next to it as a `.txt` file with the same name.

- Week 1: [`evidence/week1/`](evidence/week1/README.md)
- Weeks 2–4: [`evidence/week2-4/`](evidence/week2-4/) (screenshots, logs, Lighthouse HTML reports in `lighthouse/`, axe JSON in `axe/`)
- Chaos & resilience drills: [`evidence/drills/`](evidence/drills/) (see the last section)

> **Test-environment notes** (these affect the evidence, not the code)
> 1. The build sandbox intercepts HTTPS, so Docker images were built with temporary overrides that add its certificate. They live outside the repo, and each one only adds that certificate on top of the repo's own Dockerfiles. On a normal machine, the commands in the README work as they are.
> 2. The sandbox blocks `images.unsplash.com`, so the screenshots show labeled gray placeholders instead of listing photos. This blocking is also the **only** reason Lighthouse best-practices shows 96 (console errors from the blocked photos).
> 3. The sandbox can't download a ChromeDriver that matches its Chrome, or Alpine packages. So `@axe-core/cli` and the `audit/` Docker image were not run here. The same **axe-core 4.14.1** engine was run through Playwright instead (`audit/axe_states.py`). In CI (`.github/workflows/ci.yml`), the Docker audit job runs the real CLI.

---

## 1. Summary

| Check | Result |
|---|---|
| Client tests (Jest + React Testing Library + jest-axe) | **60/60 pass** at Week 4 sign-off; **64/64** after the resilience drills; 99.5% line coverage |
| Server tests (Jest + supertest) | **17/17 pass** at Week 4; **38/38** after adding the MLS sync; 97% line coverage |
| ESLint (`jsx-a11y` strict, `react-hooks`, `typescript-eslint`) + `tsc --strict` | **0 problems** |
| Lighthouse, production build, 3 states × mobile/desktop | Accessibility **100** ×6 · Performance **99–100** · SEO **100** · Best practices 96 (see note 2) |
| axe-core, WCAG 2.1 A/AA + best practices, 8 UI states | **0 violations, 0 incomplete** |
| Dev stack `scripts/verify.sh` | **10/10 checks pass** (now **13/13**, adding Redis and the MLS sync path) |
| Production stack (multi-stage images, nginx) | All services healthy; non-root API; no dev deps; security headers; web image 74 MB |

## 2. Week 2: Design system and accessible components

| Milestone | Evidence |
|---|---|
| Days 6–7: tokens, focus states, accessible palette | [`docs/design-tokens.md`](docs/design-tokens.md) (every color pair has a computed contrast ratio, `node scripts/contrast-check.js`) · `w2-02-skip-link-focus.png` · `w2-03-card-link-focus.png` |
| Day 8: PropertyCard (`<article>`, heading link with `::after` click target, independent favorite) | `w2-01-desktop.png` · `w2-04-favorite-pressed-focus.png` · `PropertyCard.test.tsx` (11 tests: article role, single link in h3, overlay classes, button above overlay, click doesn't trigger link, Enter/Space, tab order, no keyboard trap) |
| Day 9: SponsorBanner (`<aside>` landmark, distinct ad) and SearchFilters (explicit `<label for>`) | `SponsorBanner.test.tsx` (6) · `SearchFilters.test.tsx` (10: label binding, describedby hints, aria-invalid errors, keyboard order) |
| Responsive breakpoints | `w2-05-mobile-375.png` · no horizontal scroll at 375 px or 320 px (WCAG 1.4.10) |
| Day 10: unit tests for focus, ARIA roles, keyboard | `w2-unit-tests-client.png` / `.txt` |

**About "focus traps" (Day 10):** the UI has no modal dialogs, so nothing should trap focus. The tests instead check the WCAG 2.1.2 requirement, **No Keyboard Trap**: tabbing moves through every control and back out again (PropertyCard and SearchFilters tests). If a modal is added later, it needs a focus-trap test.

## 3. Week 3: Integration, state and dynamic search

| Milestone | Evidence |
|---|---|
| Days 11–12: debounced inputs + URL sync | `w3-01-live-search.png` (URL becomes `?q=loft`) · App tests: one request per pause in typing; URL ↔ filters on load and on Back/Forward |
| Day 13: `aria-live="polite"` result counts | Status text in every screenshot ("Showing 1 property matching your filters.") · App test checks `aria-live`, `aria-atomic` and the message |
| Day 14: empty states, network disconnects, validation | `w3-02-validation.png` · `w3-03-empty-state.png` · `w3-05-server-error-alert.png` · `w3-06-focus-after-retry.png` · tests for offline banner + auto-retry on reconnect, HTTP 500, no API calls while invalid |
| Day 15: favorites with localStorage fallback | `w3-04-favorites-persisted.png` (still saved after reload) · `useFavorites.test.tsx` (persist, restore, corrupted data, storage blocked → memory, sync across tabs) |
| API side | `w3-unit-tests-server.png` (keyword search with escaped LIKE, parameterized SQL, 400s for bad input, no leaked DB errors) · `w3-dev-verify.png` |

## 4. Week 4: Audits (Days 16–17)

Results: `w4-lighthouse.png`, `w4-axe-core.png`. Full reports: `evidence/week2-4/lighthouse/*.html`, `evidence/week2-4/axe/*.json`.

**Flags found and fixed:**

| # | Found by | Issue | Fix | Result |
|---|---|---|---|---|
| 1 | Lighthouse (desktop) | Cumulative Layout Shift 0.30: content jumped when results and the ad arrived | Skeleton placeholders reserve the results grid while loading; the sponsor slot is reserved on wide screens | CLS fixed; desktop performance 85 → 100 |
| 2 | Lighthouse (desktop, empty state) | CLS 0.15: the vertical scrollbar appeared and disappeared, shifting the centered layout | `scrollbar-gutter: stable` on `<html>` | 94 → 100 |
| 3 | Lighthouse SEO | `robots.txt` returned `index.html` (SPA fallback) | Added `client/public/robots.txt` | SEO 92 → 100 |
| 4 | Self-review while writing the Gemini prompt | "Try again" removed its own button, dropping keyboard focus to `<body>` | Focus moves to the Results heading (`tabindex="-1"`) | Test added; `w3-06-focus-after-retry.png` |
| 5 | Audit run | `run-audits.sh` failed with a relative `REPORT_DIR` | Resolve the full path before reading results | Script passes with relative paths |
| 6 | Production build | The prod and dev compose files shared a project name and would interfere | `name: real-estate-platform-prod` | Both stacks run side by side |
| 7 | First CI run on GitHub | `@axe-core/cli` tested only 1 page: the three URLs were passed as one comma-joined string | One argument per URL | CI: "Testing complete of 3 pages", 0 violations each |
| 8 | First CI run on GitHub | Best practices 79: `is-on-https` and `redirects-http`, because the audit reached nginx as `http://web` | Audit container shares web's network and tests `http://localhost` (a secure origin). **Deployment note:** serve production over HTTPS and redirect HTTP→HTTPS at the TLS layer (load balancer or host) | Best practices **100** on all 6 runs ([CI run](https://github.com/jklas45/real-estate-platform/actions/runs/48913536624)) |

No contrast, heading-order or target-size flags were raised. Those were designed in from Week 2 (see `docs/design-tokens.md`).

## 5. Day 18: Dual-AI review (**to do: Johnny**)

Prompts: [`docs/reviews/chatgpt-semantic-review.md`](docs/reviews/chatgpt-semantic-review.md) and [`docs/reviews/gemini-a11y-review.md`](docs/reviews/gemini-a11y-review.md). Generate the code to paste with `./scripts/review-bundle.sh > /tmp/review-bundle.txt`. Save the raw replies as `docs/reviews/chatgpt-response.md` and `docs/reviews/gemini-response.md`.

### 5a. ChatGPT: semantic validation

| Severity | Finding | Accepted? | Action / commit |
|---|---|---|---|
| | | | |

### 5b. Gemini: accessibility and assistive-technology edge cases

| Severity | WCAG SC | Finding | Accepted? | Action / commit |
|---|---|---|---|---|
| | | | | |

## 6. Manual screen-reader testing (**to do: Johnny**)

Follow [`docs/screen-reader-checklist.md`](docs/screen-reader-checklist.md) (15 steps). Record results:

| AT + browser | Date | Steps passed | Issues |
|---|---|---|---|
| NVDA + | | /15 | |
| VoiceOver + Safari | | /15 | |

## 7. Day 19: CI

`.github/workflows/ci.yml` runs on every pull request: **server** (lint, typecheck, test, build), **client** (lint, tests including jest-axe, build), **integration** (`docker compose up --wait` + `verify.sh`), and **audit** (production stack + Lighthouse/axe-core CLI in Docker, reports uploaded as an artifact, fails below thresholds: a11y 100, best practices 95, SEO 90, performance 80).

Verified here: the workflow parses as valid YAML, and the server and client jobs pass when replayed locally from a clean `npm ci` (`w2-unit-tests-client`, `w3-unit-tests-server`, `w4-lint`). **First green run on GitHub:** [https://github.com/jklas45/real-estate-platform/actions/runs/48913536624](https://github.com/jklas45/real-estate-platform/actions/runs/48913536624): all 4 jobs pass. On GitHub's runners (where the listing photos load), Lighthouse scores **100/100/100/100** (performance 99–100), and the real `@axe-core/cli` reports **0 violations on all 3 pages**.

## 8. Day 20: Production build validation and sign-off

`w4-prod-stack.png`: all services healthy; only nginx published (8080); `/health` and `/api` proxied same-origin; SPA deep links return 200; CSP, X-Frame-Options, nosniff and Referrer-Policy headers; API runs as `node` with `NODE_ENV=production` and no dev packages; images 74 MB (web) and 201 MB (api).

**Sign-off** (complete after §5–§7): ☐ AI review findings resolved ☐ Screen-reader checklist passed ☑ CI green on GitHub ☐ Signed: __________ Date: ______

## Chaos & Resilience Drill Log

Run on 2026-12-11 (PST) against the **production stack** (`docker-compose.prod.yml`). Files are in [`evidence/drills/`](evidence/drills/). Each terminal screenshot was rendered from the `.txt` file with the same name.

**Adapted to this repo:**
- **Containers and credentials:** container names match the drill (`real_estate_postgres_prod` and so on), but the database user and name come from `.env` (`postgres` / `real_estate_db`).
- **Ports:** the site is on **8080** (not 80). The admin API is on `127.0.0.1:5000` only; nginx returns 404 for `/api/admin/` publicly.
- **500 endpoint:** `RESO_API_BASE_URL` points at the bundled mock RESO API. Drill 2 uses its `/status/500` route instead of the external `https://httpstat.us/500`, which is blocked in the test sandbox and has been unreliable.
- **Photos:** the sandbox blocks `images.unsplash.com`, so the browser screenshots show labeled stand-ins for the working photos. The dead-image test uses a genuinely unreachable domain (`broken-domain.invalid`).
- **Screen reader:** NVDA can't run in the sandbox. Drill 3 was checked against Chrome's accessibility tree, the data NVDA reads through IA2/UIA. **The blindfolded NVDA run itself is still to do (Johnny).**

### Part 1: Safety nets added

| Safety net | Where | Verified by |
|---|---|---|
| Photo fallback: `onError` swaps in an inline "Property Photo Unavailable" SVG, once (no error loop), same 3:2 size, alt text kept | `client/src/components/PropertyCard.tsx` | 2 unit tests + Drill 2 Step 1 |
| Outage alert: `role="alert"` with "Service Temporarily Unavailable" + **Retry Connection**, inside `<main>`; focus moves to Results after retry | `client/src/App.tsx` | Unit tests + Drill 1 |
| No endless spinner: every API request times out after 10 s and shows the alert | `client/src/api.ts` | Unit test (fake timers) |
| MLS sync: BullMQ queue `mls-sync-queue` with `attempts: 3`, `backoff: exponential 2000 ms`, `removeOnComplete: 50`, `removeOnFail: false` | `server/src/ingestion/syncWorker.ts` | Unit test asserts the exact options + Drill 2 Step 2 |
| Sync never deletes: fetch and validate first, then upsert in one transaction (rollback on error) | `server/src/ingestion/{reso,upsert}.ts` | 15 unit tests (`ingestion.test.ts`, `syncWorker.test.ts`) |
| Admin trigger `POST /api/admin/trigger-sync`: `x-admin-api-key`, constant-time compare, 503 if unset, not routed by nginx | `server/src/app.ts`, `client/nginx.conf` | 6 unit tests + `verify.sh` |

Tests after Part 1: client **64**, server **38**, all passing; lint clean.

### Drill 1: Database disconnect: **PASS**

`d1-01-before.png` → `d1-02-db-down-alert.png` → `d1-03-retry-focused.png` → `d1-04-recovered.png` · log: `d1-terminal.png`

| Criterion | Result |
|---|---|
| `docker compose -f docker-compose.prod.yml stop db`, then reload | Alert appeared in **0.1 s** (API answers 500 immediately; no hang) |
| Header and search filters intact | ✔ |
| Red `role="alert"` "Service Temporarily Unavailable" + keyboard-focusable **Retry Connection** | ✔ (reached in 8 Tabs) |
| No white screen / unhandled React error | ✔ 0 uncaught errors (console shows only the browser's network log of the two 500 responses) |
| `start db`, wait 5 s, Tab to Retry Connection, Enter (no refresh) | Alert gone, **4 cards** back, same page (no reload); focus moved to the Results heading |

### Drill 2 Step 1: Dead image URL: **PASS**

`d2-01-dead-image-fallback.png`, `d2-02-fallback-card.png` · log: `d2a-terminal.png`

| Criterion | Result |
|---|---|
| `prop-101` shows the gray "Property Photo Unavailable" box | ✔ |
| Card keeps its height; grid stays aligned | ✔ image 289×193 px and card 407 px, identical to the neighboring cards |
| Alt text intact | ✔ "Front view of single-story mid-century home…" |
| URL restored afterward | ✔ (`SELECT` in log) |

Note: the project's photos are 3:2 (800×533), not the 16:9 in the drill text. The fallback uses the same 3:2 size, which is what keeps the grid aligned.

### Drill 2 Step 2: RESO API HTTP 500: **PASS**

Log: `d2b-terminal.png`

```
job 2 attempt 1/3 failed: RESO API responded with HTTP 500. Retrying in 2s
job 2 attempt 2/3 failed: RESO API responded with HTTP 500. Retrying in 4s
job 2 attempt 3/3 failed: RESO API responded with HTTP 500. No retries left: moved to the failed queue
```

| Criterion | Result |
|---|---|
| Fails, waits 2 s, retries, fails, waits 4 s, fails, moves to the failed queue | ✔ timestamps 31.794 → 33.871 (2.08 s) → 37.900 (4.03 s); mock shows exactly 3 upstream calls |
| Kept in Redis for inspection | ✔ `ZCARD …:failed` = 1; `attemptsMade=3`, `failedReason="RESO API responded with HTTP 500"` |
| Existing listings untouched | ✔ same count (4) and same md5 checksum before and after |
| Node server didn't crash | ✔ `/health` healthy during and after |
| Cleanup: real URL restored, next sync succeeds | ✔ job 3 completed: 4 listings upserted |

Note: with `attempts: 3`, BullMQ makes 3 attempts in total (2 retries), so the delays are 2 s and 4 s. The drill text's "then 8s" would need a 4th attempt. The comment in `syncWorker.ts` says this.

### Drill 3: Screen-reader defense

**Assumption:** the doc's example phrases use different labels from this app ("Featured Real Estate", "Min Price, pop up button", a submit button). Each task was checked for the same intent against this app's real labels.

**Accessibility-tree check (Chrome DevTools Protocol): before → after fixes.** Logs: `d3-axtree-before.png`, `d3-axtree-after.png`, `d3-axe-after-fixes.png`

| Task | What the tree exposes (after fixes) | Result |
|---|---|---|
| 1. Landmarks | "Homes for sale, heading level 1"; "Search properties, search"; "Sponsored, complementary"; plus banner, main, Results region, contentinfo | ✔ |
| 2. Filter form | "Keyword, searchbox" (+ hint), "Minimum price (USD), textbox", "Maximum price (USD), textbox", "Property type, combobox", "Clear filters, button"; **0 unlabeled controls**. (No submit button: results update as you type.) | ✔ |
| 3. Sponsor | "Sponsored" landmark, then visible "Sponsored" text **before** the headline; link "Check Eligibility, Pacific Coast Mortgage (opens in a new tab)" | ✔ after fix 3 |
| 4. Card facts | image alt → "$789,000" → "Downtown High-Rise Loft, heading level 3, link" → "400 South Spring St #8B, Los Angeles, CA 90013" → list "Property details" (4 items: "1 bed", "1 bath", "950 square feet", "Condo") | ✔ after fixes 1–2, 4 |
| 5. Favorite toggle | "Save Downtown High-Rise Loft to favorites, toggle button, not pressed" → Space → "pressed" | ✔ |

**Issues found and fixed (the drill says to fix anything confusing before deployment):**

| # | Issue | Fix |
|---|---|---|
| 1 | Specs read twice: "Bedrooms, 1 bed, Bathrooms, 1 bath, Interior size, 950 sq ft…" (hidden `<dt>` labels repeated the values) | Replaced the `<dl>` with a labeled list of self-describing items |
| 2 | "sq ft" read as letters by some screen readers | Visible "sq ft" is `aria-hidden`; screen readers hear "square feet" |
| 3 | Sponsor link name had a stray space: "Check Eligibility , Pacific…" | Explicit `aria-label` that still starts with the visible text (WCAG 2.5.3) |
| 4 | Address split into 7 text fragments (could make screen readers stop on each piece) | Rendered as one string |
| 5 | Lists styled `list-style: none` lose their list role in Safari/VoiceOver | `role="list"` on the specs and results lists |

Regression check after the fixes: axe-core **0 violations / 0 incomplete** in 8 states; Lighthouse accessibility **100** in all 6 runs; 64 client tests pass.

**Blindfolded NVDA run (to do: Johnny).** Screen dimmed or covered; one person on the keyboard, one recording. NVDA keys: Tab/Shift+Tab, Down Arrow, H (headings), D (landmarks), Insert+F7 (elements list). Start the stack with `docker compose -f docker-compose.prod.yml up -d` and open http://localhost:8080.

| Task | What you should hear (this app) | NVDA + browser | Pass / Fail | Notes |
|---|---|---|---|---|
| 1. Landmarks | "Homes for sale, heading level 1" · "Search properties, search landmark" · "Sponsored, complementary landmark" | | | |
| 2. Filter form | "Minimum price (USD), edit" · "Property type, combo box" (never "unlabeled") | | | |
| 3. Sponsor | "Sponsored" before "Pacific Coast Mortgage, heading level 2" · "Check Eligibility, Pacific Coast Mortgage (opens in a new tab), link" | | | |
| 4. Card facts | price · title "heading level 3" · full address · "list with 4 items: 3 beds, 2 baths, 2,100 square feet, Single-family home" | | | |
| 5. Favorite | "Save Mid-Century Modern Villa to favorites, toggle button, not pressed" → Space → "pressed" | | | |

Recorded by: __________ Date: ______

## Security Hardening

Run on 2026-12-11 (PST) on branch `feature/security-hardening` (built on `feature/chaos-resilience-drills`). Files are in [`evidence/security/`](evidence/security/).

### Part 1: Secrets and Git history: **clean, no rewrite needed**

`01-secrets-audit.png`: `git ls-files .env` → nothing; `git log --all -- .env` → `.env` was **never committed** on any branch. `git log --all -S "postgres_secure_pass"` → only `.env.example` (the committed dev template). The same goes for the dev admin-key placeholder. A full-history scan for credential assignments and cloud/API key formats (GitHub, OpenAI-style, AWS, private keys) found nothing.

**Decision: no `filter-branch` rewrite.** The doc's scrub removes `.env` from history, but `.env` was never there. Rewriting every commit and force-pushing all branches would change nothing. The dev defaults are public on purpose, so the fix is to keep them out of production:
- `scripts/generate-prod-env.sh` writes `.env` with `openssl rand -hex 16` (DB password) and `rand -hex 32` (admin key), `prod_re_admin` / `real_estate_prod`, `NODE_ENV=production` and `FRONTEND_URL`, at mode 600 (`02-generate-prod-env.png`; values redacted).
- `.env.production.example` is a placeholder template; `.gitignore` now ignores every `.env.*` except the two templates.
- The API logs a `SECURITY WARNING` at startup if production runs with the `.env.example` password or a weak admin key (unit-tested).

### Parts 2–3: API hardening

| Control | Implementation (`server/src/security.ts`, `app.ts`) |
|---|---|
| Security headers | `helmet()` (nosniff, `X-Frame-Options: SAMEORIGIN`, CSP, HSTS, COOP/CORP…) + `x-powered-by` disabled |
| Strict CORS | Exact-match allowlist from `FRONTEND_URL` (comma-separated allowed); methods GET/POST; headers Content-Type/Authorization. Other origins get **no** `Access-Control-Allow-Origin` (not a 500 error, unlike the doc's `callback(new Error)`) |
| Body limit | `express.json({ limit: '10kb' })`; oversized → JSON `413`, malformed → JSON `400` (no HTML stack traces) |
| Public rate limit | 100 req / 15 min / IP on `/api/*` (`RateLimit-*` headers). `/health` is exempt so container healthchecks never trip it |
| Strict rate limit | 5 req / hour / IP on `POST /api/admin/trigger-sync`; failed key guesses count too |
| Real client IP | `TRUST_PROXY=1` in production: per-visitor limits behind nginx, and a forged `X-Forwarded-For` can't reset them (`04-extra-checks.png`) |
| Input validation | `minPrice`/`maxPrice`: digits only, 0–100,000,000 (rejects `-500`, `1e5`, `1.5`, arrays) → `{"error":"Invalid minPrice parameter."}`; `propertyType`: case-insensitive allowlist; `q`: single string ≤100 chars, LIKE wildcards escaped; **`LIMIT 50`** per response |
| Admin route | Already had the key check (constant-time, stronger than the doc's `!==`); now also `strictActionLimiter`, loopback-only port, `404` from nginx |
| Info leaks | `/health` no longer returns raw DB driver errors in production |
| Friendly 429 in UI | The client explains "Too many searches…" instead of showing "(429)" |

Tests: server **60** (new `security.test.ts`: headers, CORS allow/deny/preflight, 413/400, 105-request → 429, admin 5/hour, brute-force counting, trusted proxy, weak-secret warning); client **65**.

### Part 4: Non-root production images

| Container | User | How |
|---|---|---|
| `real_estate_api_prod` | `node` | Multi-stage; `npm ci --omit=dev`; app files stay root-owned and read-only to `node` (stricter than the doc's `chown -R node`) |
| `real_estate_client_prod` | `nginx` (UID 101), master **and** workers | `nginxinc/nginx-unprivileged:1.27-alpine`, listening on 8080 |
| `real_estate_postgres_prod`, `real_estate_redis_prod` | n/a | **Not published** to the host at all |

**Kept from this repo (safer than the doc's compose):** nginx serves the app and proxies `/api` on the **same origin**, so the API is published on `127.0.0.1:5000` only, not `0.0.0.0:5000`. The site stays on 8080, not 80. The images build from the repo root for `shared/` types.

### Part 5: Verification: **all pass** (`03-verification.png`)

| Command | Expected | Result |
|---|---|---|
| `docker exec real_estate_api_prod whoami` | `node` | `node` ✔ |
| `docker exec real_estate_client_prod whoami` | `nginx` | `nginx` ✔ (master and worker processes too) |
| `curl -I -H "Origin: https://evil-hacker-site.com" …/api/properties` | nosniff, SAMEORIGIN, no X-Powered-By, no ACAO | ✔ all four (the real origin `http://localhost:8080` does get ACAO) |
| `curl -i "…?minPrice=-500"` | `400` + `{"error":"Invalid minPrice parameter."}` | ✔ exact |
| 105-request loop | final requests `429` | last 5 = `429` ✔ |

**Regression after hardening:** Lighthouse accessibility **100** ×6; axe-core **0 violations** in 8 states (`06-axe-regression.png`); `verify.sh` **15/15** on the dev stack, including the new helmet and CORS checks (`07-verify-dev.png`); the dev client (3000 → API 5000, cross-origin) still loads.

**Known limitation:** rate-limit counters live in each API process's memory. They reset when the API restarts, and they aren't shared across replicas. To run several API containers, switch the limiter to a Redis store (`rate-limit-redis`), which can use the Redis that's already in the stack.

## Go-To-Market: CI Gate and Operations

Run on 2026-12-11 (PST) on branch `feature/go-to-market-ci`. Files are in [`evidence/go-to-market/`](evidence/go-to-market/).

### Part 1: Playwright + axe-core gate: **11 passed**

`client/tests/a11y.spec.ts`, run with `npm run test:a11y` against the production stack (`01-playwright-a11y.png`):
- **Zero WCAG 2.1 A/AA violations** in 6 states: main page, 375 px mobile, favorite pressed + saved-only, empty state, validation errors, outage alert.
- **Keyboard:** full tab order (skip link → header → Keyword → Min → Max → Type → Clear → Saved-only → each card's heading link then its favorite button → sponsor CTA) with no keyboard trap; the skip link moves focus to `<main>`; a visible focus outline on every stop; the favorite toggle works with Space/Enter; result counts are announced in the polite live region.

**Adapted from the guide:** its keyboard test targets `#filter-min-price` and `#filter-property-type` selects and an "Apply filters" button. This app uses labeled text fields, results that update as you type, and no Apply button, and its sponsor banner follows the results. The test asserts this app's real order.

**Negative control** (`02-negative-control.png`): a temporary test injected an image with no alt text, low-contrast text and an unlabeled input into the live page. The gate **failed**, naming `#no-alt` (image-alt, critical), `#low-contrast` (color-contrast, serious) and `#unlabeled-input` (label, critical). It needed `bypassCSP`, because the production CSP blocks inline styles, so injected low-contrast styling couldn't even render otherwise.

Sandbox note: `npx playwright install chromium` is blocked here (`cdn.playwright.dev`), so local runs used the installed Chrome through `CHROME_PATH`. CI installs Chromium normally.

### Part 2: `build-and-audit` CI quality gate

Added to `.github/workflows/ci.yml`. On every PR into `main` it:
1. creates `.env` with **fresh random secrets** (`generate-prod-env.sh`) instead of the guide's hard-coded CI password
2. boots the full production stack (`up --build --wait`)
3. waits for `/health`
4. runs the Playwright + axe-core suite
5. uploads the HTML report, then tears down

It runs next to the existing lint/test/build, `verify.sh` and Lighthouse jobs. Branch-protection steps, with the exact check names, are in [`docs/branch-protection.md`](docs/branch-protection.md). **To do (Johnny):** open the PR, confirm `build-and-audit` is green, enable protection, and screenshot the PR.

### Part 3: RUNBOOK.md: commands tested

[`RUNBOOK.md`](RUNBOOK.md) covers first deploy on Ubuntu 24.04, endpoints, updates, MLS sync, backup/restore, rollback and troubleshooting.

| Runbook section | Tested result |
|---|---|
| Backup (`pg_dump --clean --if-exists`) | 5,186-byte dump; gzip/cron variant also tested (`03-runbook-backup-restore-sync.png`) |
| Disaster + restore (single transaction, `ON_ERROR_STOP`) | Deleted a listing and the sponsor → restored to 4 listings / 1 sponsor; full delete → gzip restore → 4 listings; site served the restored data |
| The guide's plain `pg_dump` restore | **Fails** on a live DB ("relation already exists", "duplicate key"), so the runbook uses `--clean --if-exists` |
| Manual sync | `202 queued` → job completed (4 upserted) |
| 15-minute schedule (new: `SYNC_INTERVAL_MINUTES`) | Ran at startup; next run stored in Redis exactly 900,000 ms later; 3 new unit tests |
| Rollback (`git checkout <good>` + rebuild) | Healthy in ~17 s on the previous commit (scheduler absent = old code live), then rolled forward (`04-runbook-rollback.png`) |

**Adapted from the guide:** the API isn't published on `:5000` publicly. It's served same-origin at `http://<SERVER_IP>/api` (health at `/health`), and admin calls go to `127.0.0.1:5000` on the server. Port 80 comes from `WEB_PORT=80` mapped to NGINX's 8080. First deploy uses `generate-prod-env.sh`, never `cp .env.example`.

### Part 4: Final capstone sign-off checklist

| Artifact / Check | Verification | Status |
|---|---|---|
| **Green CI Pipeline** | PR on GitHub showing `build-and-audit` passing | ☐ **Johnny:** open the PR from `feature/go-to-market-ci` → screenshot. All 5 jobs pass locally; the 4 earlier jobs are green on GitHub ([run](https://github.com/jklas45/real-estate-platform/actions/runs/48917982816)) |
| **Security Hardening** | `docker exec real_estate_api_prod whoami` → `node` | ☑ `evidence/security/03-verification.png` |
| **Chaos Drill Log** | DB disconnect, broken image fallback, screen-reader table | ☑ Drills 1–2 documented above; ☐ **Johnny:** the blindfolded NVDA columns |
| **Live Staging URL** | Public IP/domain loads the 1/2/3-column grid with zero console errors | ☐ **Johnny:** deploy with RUNBOOK §0 (needs your cloud account). Verified on the local production stack: 1 / 2 / 3 columns at 375 / 768 / 1280 px, no horizontal scroll, **0 console errors** (`05-responsive-grid.png`, `06-grid-*.png`) |
| **Operations Runbook** | `RUNBOOK.md` in root with tested backup/restore | ☑ Committed; every command tested (Part 3 above) |
