# EVIDENCE.md: Real Estate Platform (Weeks 1–4)

Evidence for each milestone in the 4-week plan. Everything below was run on **2026-12-11 (PST)**. Each terminal screenshot was rendered from real command output, and the raw output is saved next to it as a `.txt` file with the same name.

- Week 1: [`evidence/week1/`](evidence/week1/README.md)
- Weeks 2–4: [`evidence/week2-4/`](evidence/week2-4/) (screenshots, logs, Lighthouse HTML reports in `lighthouse/`, axe JSON in `axe/`)

> **Test-environment notes** (these affect the evidence, not the code)
> 1. The build sandbox intercepts HTTPS, so Docker images were built with temporary overrides that add its certificate. They live outside the repo, and each one only adds that certificate on top of the repo's own Dockerfiles. On a normal machine, the commands in the README work as they are.
> 2. The sandbox blocks `images.unsplash.com`, so the screenshots show labeled gray placeholders instead of listing photos. This blocking is also the **only** reason Lighthouse best-practices shows 96 (console errors from the blocked photos).
> 3. The sandbox can't download a ChromeDriver that matches its Chrome, or Alpine packages. So `@axe-core/cli` and the `audit/` Docker image were not run here. The same **axe-core 4.14.1** engine was run through Playwright instead (`audit/axe_states.py`). In CI (`.github/workflows/ci.yml`), the Docker audit job runs the real CLI.

---

## 1. Summary

| Check | Result |
|---|---|
| Client tests (Jest + React Testing Library + jest-axe) | **60/60 pass**; 99.5% line coverage |
| Server tests (Jest + supertest) | **17/17 pass**; 97% line coverage |
| ESLint (`jsx-a11y` strict, `react-hooks`, `typescript-eslint`) + `tsc --strict` | **0 problems** |
| Lighthouse, production build, 3 states × mobile/desktop | Accessibility **100** ×6 · Performance **99–100** · SEO **100** · Best practices 96 (see note 2) |
| axe-core, WCAG 2.1 A/AA + best practices, 8 UI states | **0 violations, 0 incomplete** |
| Dev stack `scripts/verify.sh` | **10/10 checks pass** |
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
