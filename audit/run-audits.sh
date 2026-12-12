#!/usr/bin/env bash
# Runs Lighthouse (mobile + desktop) and @axe-core/cli against the app and fails
# if any page falls below the thresholds. Reports go to $REPORT_DIR.
#
# In Docker (recommended, see docker-compose.audit.yml):
#   docker compose -f docker-compose.prod.yml -f docker-compose.audit.yml run --rm audit
# Locally: BASE_URL=http://localhost:8080 CHROME_PATH=$(which google-chrome) ./audit/run-audits.sh
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"
REPORT_DIR="${REPORT_DIR:-/audit/reports}"
CHROME_PATH="${CHROME_PATH:-/usr/bin/chromium-browser}"
CHROMEDRIVER_PATH="${CHROMEDRIVER_PATH:-/usr/bin/chromedriver}"
MIN_A11Y="${MIN_A11Y:-100}"
MIN_BEST="${MIN_BEST:-95}"
MIN_SEO="${MIN_SEO:-90}"
MIN_PERF="${MIN_PERF:-80}"
SKIP_AXE_CLI="${SKIP_AXE_CLI:-0}"
export CHROME_PATH

# Pages in different states: default results, empty state, validation error.
PAGES=("/" "/?q=no-such-home" "/?minPrice=900000&maxPrice=100")
NAMES=("home" "empty-state" "validation-error")

mkdir -p "$REPORT_DIR"
fail=0

echo "Waiting for $BASE_URL ..."
for _ in $(seq 1 60); do curl -fsS "$BASE_URL/" >/dev/null 2>&1 && break; sleep 2; done

for i in "${!PAGES[@]}"; do
  url="$BASE_URL${PAGES[$i]}"
  for form in mobile desktop; do
    out="$REPORT_DIR/lighthouse-${NAMES[$i]}-$form"
    preset=()
    [ "$form" = desktop ] && preset=(--preset=desktop)
    echo "Lighthouse ($form): $url"
    lighthouse "$url" "${preset[@]}" --quiet \
      --only-categories=performance,accessibility,best-practices,seo \
      --chrome-flags="--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage" \
      --output=json --output=html --output-path="$out" >/dev/null
    node -e '
      const r = require(require("path").resolve(process.argv[1]));
      const [min] = [{a:+process.argv[2], b:+process.argv[3], s:+process.argv[4], p:+process.argv[5]}];
      const c = r.categories, pct = (k) => Math.round(c[k].score * 100);
      const row = { performance: pct("performance"), accessibility: pct("accessibility"),
                    "best-practices": pct("best-practices"), seo: pct("seo") };
      const bad = [];
      if (row.accessibility < min.a) bad.push("accessibility");
      if (row["best-practices"] < min.b) bad.push("best-practices");
      if (row.seo < min.s) bad.push("seo");
      if (row.performance < min.p) bad.push("performance");
      // List every scored audit below 100% so CI logs show exactly what to fix.
      const failing = [];
      for (const [cat, c] of Object.entries(r.categories))
        for (const ref of c.auditRefs) {
          const a = r.audits[ref.id];
          if (ref.weight > 0 && a.score !== null && a.score < 1) failing.push(cat + ":" + a.id);
        }
      console.log("  " + JSON.stringify(row));
      if (failing.length) console.log("  audits below 100%: " + failing.join(", "));
      if (bad.length) { console.log("  BELOW THRESHOLD: " + bad.join(", ")); process.exit(1); }
    ' "$out.report.json" "$MIN_A11Y" "$MIN_BEST" "$MIN_SEO" "$MIN_PERF" || fail=1
  done
done

if [ "$SKIP_AXE_CLI" != 1 ]; then
  urls=()
  for pg in "${PAGES[@]}"; do urls+=("$BASE_URL$pg"); done
  echo "axe-core CLI (WCAG 2.1 A/AA + best practices): ${urls[*]}"
  # One argument per URL (a comma-joined string is treated as a single page).
  axe "${urls[@]}" \
    --tags wcag2a,wcag2aa,wcag21a,wcag21aa,best-practice \
    --chromedriver-path "$CHROMEDRIVER_PATH" \
    --chrome-path "$CHROME_PATH" \
    --chrome-options="headless=new,no-sandbox,disable-gpu,disable-dev-shm-usage" \
    --load-delay 1500 \
    --save "axe-results.json" --dir "$REPORT_DIR" \
    --exit || fail=1
fi

if [ $fail -eq 0 ]; then echo "All audits passed."; else echo "Audit failures. See $REPORT_DIR"; fi
exit $fail
