# Design tokens and accessibility rules

Defined in `client/tailwind.config.js` and `client/src/index.css`. The ratios below were computed with the WCAG 2.1 relative-luminance formula. The script that computes them is in the Week 4 evidence notes.

## Color

| Token | Hex | Used for | Contrast | WCAG AA requirement |
|---|---|---|---|---|
| `ink` | `#0f172a` | Body text | 17.85:1 on white | 4.5:1 ✔ |
| `ink-muted` | `#475569` | Secondary text, hints | 7.58:1 on white; 7.24:1 on `slate-50` | 4.5:1 ✔ |
| `ink-subtle` | `#64748b` | Tertiary text | 4.76:1 on white | 4.5:1 ✔ |
| `brand-600` | `#1d4ed8` | Links, primary buttons | 6.70:1 on white; white text on it 6.70:1 | 4.5:1 ✔ |
| `brand-700` | `#1e40af` | Hover/active | 8.72:1 on white | 4.5:1 ✔ |
| `danger` | `#b91c1c` | Errors, saved-heart fill | 6.47:1 on white | 4.5:1 ✔ |
| `success` | `#15803d` | Success text | 5.02:1 on white | 4.5:1 ✔ |
| `field` | `#64748b` | Form control borders | 4.76:1 on white | 3:1 non-text (1.4.11) ✔ |
| `focus` | `#c2410c` | Focus ring | 5.18:1 on white | 3:1 (1.4.11 / 2.4.7) ✔ |
| `sponsor-text` | `#78350f` | Ad text | 8.75:1 on `#fffbeb` | 4.5:1 ✔ |
| `sponsor-border` | `#b45309` | Ad border | 4.84:1 on `#fffbeb` | 3:1 ✔ |
| `line` | `#94a3b8` | Decorative card borders only | 2.56:1 | Not needed: never the only cue |

## Focus

- A single `:focus-visible` rule: 3 px solid `focus` outline with a 2 px offset, on every focusable element. Never `outline: none` without a replacement.
- The offset puts the ring on the page background (white), so it stays at 5.18:1 even next to blue buttons.
- In forced-colors (Windows High Contrast) the ring switches to the system `Highlight` color.

## Targets and spacing

- Interactive controls are at least **44×44 px** (`min-h-target`, `min-w-target`). That meets WCAG 2.5.5 (AAA) and comfortably exceeds the 24 px minimum of 2.5.8 in WCAG 2.2.
- Body text uses the browser's default size (16 px) and relative units, so it scales with user zoom.

## Breakpoints

Mobile-first: `sm` 640 px (2-column results), `xl` 1280 px (3 columns), `lg` 1024 px (sponsor moves to a sidebar). Verified to reflow at 320 px wide with no horizontal scrolling (WCAG 1.4.10).

## Motion

`prefers-reduced-motion: reduce` disables animations and transitions globally, including the loading skeleton's pulse.

## Status and color

Color is never the only signal. Errors add a thicker border, a ⚠ icon and text. The saved state is exposed with `aria-pressed` and a filled icon. The ad has a visible "Sponsored" label.
