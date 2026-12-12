#!/usr/bin/env sh
# Prints the UI source files as one paste-ready block for the Day 18 AI reviews.
# Usage: ./scripts/review-bundle.sh > /tmp/review-bundle.txt
set -eu
cd "$(dirname "$0")/.."
for f in \
  shared/types.ts \
  client/index.html \
  client/src/index.css \
  client/tailwind.config.js \
  client/src/App.tsx \
  client/src/components/PropertyCard.tsx \
  client/src/components/SponsorBanner.tsx \
  client/src/components/SearchFilters.tsx \
  client/src/lib/filters.ts \
  client/src/hooks/useFavorites.ts; do
  printf '\n===== FILE: %s =====\n' "$f"
  cat "$f"
done
