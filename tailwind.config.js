/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: 'var(--color-forest)',
        'deep-green': 'var(--color-deep-green)',
        'wa-green': 'var(--color-wa-green)',
        emerald: 'var(--color-emerald)',
        mint: 'var(--color-mint)',
        'pale-mint': 'var(--color-pale-mint)',
        'soft-bg': 'var(--color-soft-bg)',
        surface: 'var(--color-surface)',
        ink: 'var(--color-text-primary)',
        'ink-muted': 'var(--color-text-secondary)',
        'line-subtle': 'var(--color-border)',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-sans)'],
      },
      boxShadow: {
        soft: '0 10px 30px -10px rgba(6, 28, 21, 0.1)',
        card: '0 24px 60px -18px rgba(6, 28, 21, 0.24)',
      },
    },
  },
  plugins: [],
};
