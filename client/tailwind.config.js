/** @type {import('tailwindcss').Config} */
// Design tokens. Every text/background pair used in the UI meets WCAG 2.1 AA
// (4.5:1 normal text, 3:1 large text and UI components). Contrast ratios
// against white (#ffffff) are noted next to each token; see docs/design-tokens.md.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          600: '#1d4ed8', // 6.70:1 on white: links, primary buttons
          700: '#1e40af', // 8.72:1 on white: hover/active
          900: '#1e3a8a',
        },
        ink: {
          DEFAULT: '#0f172a', // 17.85:1 on white: body text
          muted: '#475569', // 7.58:1 on white: secondary text
          subtle: '#64748b', // 4.76:1 on white: tertiary text (normal size OK)
        },
        line: '#94a3b8', // 2.56:1: decorative borders only (never the sole indicator)
        field: '#64748b', // 4.76:1: form control borders (>= 3:1 non-text contrast)
        danger: '#b91c1c', // 6.47:1 on white: errors
        success: '#15803d', // 5.02:1 on white
        sponsor: {
          bg: '#fffbeb',
          border: '#b45309', // 4.84:1 on #fffbeb
          text: '#78350f', // 8.75:1 on #fffbeb
        },
        focus: '#c2410c', // 5.18:1 on white: focus ring, distinct from link blue
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      minHeight: {
        target: '44px', // WCAG 2.5.5 enhanced target size (AA 2.5.8 in 2.2 needs 24px)
      },
      minWidth: {
        target: '44px',
      },
      screens: {
        // Mobile-first breakpoints used by the results grid
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
      },
    },
  },
  plugins: [],
};
