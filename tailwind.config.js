/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Semua warna mengarah ke CSS variable supaya satu atribut
        // data-theme di <html> menukar seluruh palet (light/dark) sekaligus.
        vault: {
          bg: 'rgb(var(--vault-bg) / <alpha-value>)',
          surface: 'rgb(var(--vault-surface) / <alpha-value>)',
          elevated: 'rgb(var(--vault-elevated) / <alpha-value>)',
          line: 'rgb(var(--vault-line) / <alpha-value>)',
          text: 'rgb(var(--vault-text) / <alpha-value>)',
          muted: 'rgb(var(--vault-muted) / <alpha-value>)',
          success: 'rgb(var(--vault-success) / <alpha-value>)',
          info: 'rgb(var(--vault-info) / <alpha-value>)',
          danger: 'rgb(var(--vault-danger) / <alpha-value>)',
          warn: 'rgb(var(--vault-warn) / <alpha-value>)',
          editor: 'rgb(var(--vault-editor) / <alpha-value>)',
          'editor-text': 'rgb(var(--vault-editor-text) / <alpha-value>)',
          gutter: 'rgb(var(--vault-gutter) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'monospace'],
      },
      keyframes: {
        'pulse-line': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.35' },
        },
        'ticker-in': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scan': {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(400%)' },
        },
      },
      animation: {
        'pulse-line': 'pulse-line 1.6s ease-in-out infinite',
        'ticker-in': 'ticker-in 320ms ease-out both',
        scan: 'scan 2.6s linear infinite',
      },
    },
  },
  plugins: [],
};
