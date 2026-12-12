# Day 18 · Review 2: Gemini (accessibility and assistive-technology edge cases)

**How to run:** use the same bundle as the ChatGPT review (`./scripts/review-bundle.sh`). Start a new Gemini chat, paste the prompt below, then paste the bundle. Save the full reply to `docs/reviews/gemini-response.md`. Record the findings, and what you did about each one, in `EVIDENCE.md` §5.

---

## Prompt (copy everything below this line)

You are an accessibility specialist reviewing a React + TypeScript real-estate search page against **WCAG 2.1 AA**. Focus on how it behaves with **assistive technology**, especially the edge cases automated tools (axe-core, Lighthouse) cannot detect. Automated scans already report zero violations, so do not repeat generic checks. Look for real-world AT problems.

Analyze these scenarios and say what a user would actually experience, naming the specific AT where behavior differs (NVDA + Firefox/Chrome, JAWS + Chrome, VoiceOver + Safari on macOS and iOS, TalkBack + Chrome, Windows Voice Access / Dragon, switch access, screen magnifiers at 400%):

1. **Live region:** the role="status" aria-live="polite" aria-atomic="true" result count updates after a 350 ms debounce while the user types. Will it be announced, interrupted, or announced twice? Does a region that already exists at page load (and is filled later) work in each AT? Is "Fix the highlighted fields to update results." helpful there?
2. **Stretched-link cards:** the heading link has an ::after overlay covering the card, and the favorite button sits above it (z-10). What do screen-reader virtual cursor, touch exploration (VoiceOver/TalkBack), voice control ("click Downtown High-Rise Loft") and magnifier users experience?
3. **Favorite toggle:** the button has aria-pressed and a visually hidden name "Save {title} to favorites". Is the state change announced on press in each AT? Is the name/state combination clear?
4. **Validation:** errors appear while typing (aria-invalid plus aria-describedby to an error message, no role="alert"). Will users notice? Should errors be deferred until blur? Is the text input with inputmode="numeric" better than type="number" here?
5. **Sponsor banner:** an aside labeled "Sponsored" with an h2, and a CTA link whose name is "Check Eligibility, Pacific Coast Mortgage (opens in a new tab)". Is the advertisement clearly distinguished for blind and cognitive-disability users? Any Label-in-Name (2.5.3) issue for voice control?
6. **Focus management:** after "Clear filters", focus moves to the first field. After "Try again", focus moves to the "Results" heading (tabindex=-1) because the alert and its button unmount. Is that the best target? Is any focus lost or sent to body? Should focus move on error or empty states?
7. **Loading states:** skeleton placeholders are aria-hidden, and the results list gets aria-busy while reloading. Problems?
8. **Reflow, zoom and text spacing:** 320 px width, 400% zoom, the WCAG 1.4.12 text-spacing bookmarklet, Windows forced-colors mode (the focus ring uses Highlight there). Anything likely to break?
9. **Motion and timing:** debounce, the pulse animation (honors prefers-reduced-motion), no time limits. Anything else?

Output format:
- A table with columns: Severity (Blocker/High/Medium/Low), WCAG SC, Scenario, Affected AT, What happens, Recommended fix (with code).
- A short "manual test script": the exact steps I should run with NVDA and VoiceOver to confirm your top 5 concerns.
- Mark anything you are unsure about as "needs manual verification" instead of stating it as fact.

[Paste the bundle from scripts/review-bundle.sh here]
