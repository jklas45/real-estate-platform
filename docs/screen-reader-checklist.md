# Manual screen-reader checklist (Week 4)

Automated tools catch roughly a third of accessibility problems. Run this checklist yourself with at least **NVDA + Chrome or Firefox** (Windows, free) and **VoiceOver + Safari** (macOS: Cmd+F5; iOS: Settings > Accessibility). Start the production stack first (`docker compose -f docker-compose.prod.yml up -d`, then http://localhost:8080).

Record Pass/Fail and notes in `EVIDENCE.md` §6.

| # | Step | Expected result | NVDA | VoiceOver |
|---|---|---|---|---|
| 1 | Load the page and press Tab once | "Skip to main content" link appears and is announced; Enter moves to main | | |
| 2 | Open the landmarks list (NVDA: Insert+F7, Landmarks; VO: rotor, Landmarks) | banner, main, search "Search properties", complementary "Sponsored", contentinfo | | |
| 3 | Open the headings list | h1 Homes for sale, h2 Search properties, h2 Results, h3 per listing, h2 Pacific Coast Mortgage | | |
| 4 | Tab to the Keyword field | "Keyword, edit, City, street, ZIP code or title" | | |
| 5 | Type `loft` and wait 1 s | Announces "Showing 1 property matching your filters." once | | |
| 6 | In Minimum price type `abc` | Field reads as invalid, error message read as its description; status says "Fix the highlighted fields…" | | |
| 7 | Clear filters (Tab to button, Enter) | Focus returns to Keyword; count announced | | |
| 8 | Arrow (virtual cursor) through a listing | Image alt, price, heading link, address, beds/baths/size/type each read once | | |
| 9 | Tab to a heart button and press Space | "Save … to favorites, toggle button, not pressed" becomes "pressed"; header count updates | | |
| 10 | Check "Show saved homes only" | Count announced ("matching your saved list") | | |
| 11 | Stop the API (`docker compose -f docker-compose.prod.yml stop api`), then change a filter | Alert "Couldn't load properties…" is announced; "Try again" is reachable | | |
| 12 | Sponsored CTA link | "Check Eligibility, Pacific Coast Mortgage (opens in a new tab), link" | | |
| 13 | 400% browser zoom | No horizontal scrolling; nothing cut off; focus ring visible | | |
| 14 | Windows High Contrast (Alt+Left Shift+Print Screen) | Borders, focus ring and the heart state remain visible | | |
| 15 | Voice control ("click Keyword", "click Downtown High-Rise Loft") | Targets activate by their visible names | | |
