/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#070b14',
          900: '#0b1120',
          850: '#0f172a',
          800: '#131d33',
          700: '#1b2845',
          600: '#263556',
        },
        vault: {
          blue: '#3b82f6',
          cyan: '#22d3ee',
          violet: '#8b5cf6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 12px 32px -16px rgba(2,6,23,0.85)',
        glow: '0 0 0 1px rgba(59,130,246,0.28), 0 10px 30px -10px rgba(59,130,246,0.25)',
      },
    },
  },
  plugins: [],
};
