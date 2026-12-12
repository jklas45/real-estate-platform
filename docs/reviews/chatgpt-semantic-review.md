# Day 18 · Review 1: ChatGPT (semantic HTML validation)

**How to run:** generate the code bundle with `./scripts/review-bundle.sh > /tmp/review-bundle.txt`, start a new ChatGPT chat, paste the prompt below, then paste the bundle. Save the full reply to `docs/reviews/chatgpt-response.md`. Record the findings, and what you did about each one, in `EVIDENCE.md` §5.

---

## Prompt (copy everything below this line)

You are reviewing a React + TypeScript real-estate search page for **semantic HTML correctness**. Judge the rendered markup, not styling. Be specific and cite file names and line content.

For each component (PropertyCard, SponsorBanner, SearchFilters, App layout), evaluate:

1. **Element choice:** is each element the most semantic one available? (article vs div, aside vs section, dl/dt/dd for listing details, button vs link, form role="search", ul/li for results)
2. **Landmarks:** are header/main/aside/footer and the search landmark used correctly? Is any landmark nested where it shouldn't be (for example, a complementary landmark inside main)? Does every landmark that needs one have a name?
3. **Heading outline:** one h1? Is the order logical with no skipped levels? Do card headings fit the outline (h2 "Results", then h3 per card)?
4. **Links vs buttons:** do links navigate and buttons act? Is the "stretched link" (heading link plus ::after overlay) a sound pattern here, and does the favorite button stay an independent control?
5. **Forms:** explicit label/for binding, input types and inputmode, use of aria-invalid and aria-describedby, noValidate together with custom errors, behavior with no submit button.
6. **ARIA hygiene:** flag any ARIA that duplicates native semantics, conflicts with it, or could be replaced by a native element. Check aria-pressed, aria-live, aria-atomic, aria-busy and aria-hidden usage.
7. **Lists and data:** is dl the right structure for beds/baths/sqft/type? Is the list of results a list?

Output format:
- A table with columns: Severity (High/Medium/Low/Info), Component, Finding, Evidence (code snippet), Recommended fix.
- Then a short list of the things done well, so I know what not to change.
- Do not suggest visual or styling changes. Do not invent issues: if something is correct, say so.

[Paste the bundle from scripts/review-bundle.sh here]
