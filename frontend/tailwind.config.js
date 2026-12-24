/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          950: '#05080f',
          900: '#0a101d',
          850: '#0f172a',
          800: '#131f35',
          700: '#1e2f4f',
          600: '#2d446e',
        },
        turf: {
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
        },
        gold: {
          400: '#fbbf24',
          500: '#f59e0b',
        },
        crimson: {
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(16, 185, 129, 0.22)',
        'glow-crimson': '0 0 24px rgba(239, 68, 68, 0.28)',
        'glow-gold': '0 0 24px rgba(245, 158, 11, 0.24)',
        card: '0 10px 35px rgba(2, 6, 23, 0.55)',
      },
      keyframes: {
        'score-pop': {
          '0%': { transform: 'scale(1)', filter: 'brightness(1)' },
          '35%': { transform: 'scale(1.14)', filter: 'brightness(1.35)' },
          '100%': { transform: 'scale(1)', filter: 'brightness(1)' },
        },
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'pulse-live': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.45', transform: 'scale(1.3)' },
        },
      },
      animation: {
        'score-pop': 'score-pop 550ms cubic-bezier(0.22, 1, 0.36, 1)',
        'slide-in': 'slide-in 320ms ease-out',
        shimmer: 'shimmer 1.8s infinite linear',
        'pulse-live': 'pulse-live 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
