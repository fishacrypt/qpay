/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        app: '#F5F7F6',
        surface: '#FFFFFF',
        raised: '#F0F3F2',
        field: '#F8FAF9',
        brand: { DEFAULT: '#00B89C', dim: '#008F7A' },
        danger: '#D9364F',
        warn: '#FACC15',
        info: '#47C6EB',
        orange: '#F77C36',
        ink: {
          DEFAULT: '#17211F',
          2: 'rgba(23,33,31,0.68)',
          3: 'rgba(23,33,31,0.48)',
          4: 'rgba(23,33,31,0.38)',
        },
      },
      borderColor: {
        line: 'rgba(23,33,31,0.10)',
        'line-2': 'rgba(23,33,31,0.15)',
      },
      backgroundColor: {
        wash: 'rgba(23,33,31,0.035)',
        'wash-2': 'rgba(23,33,31,0.045)',
        'wash-3': 'rgba(23,33,31,0.06)',
        'wash-hover': 'rgba(23,33,31,0.09)',
        'brand-soft': 'rgba(0,184,156,0.12)',
        'danger-soft': 'rgba(255,61,87,0.11)',
        'warn-soft': 'rgba(250,204,21,0.12)',
        'info-soft': 'rgba(71,198,235,0.12)',
      },
      borderRadius: { card: '16px' },
      maxWidth: { content: '1600px' },
      keyframes: {
        fadeUp: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
      },
      animation: { fadeUp: 'fadeUp .35s ease both', shimmer: 'shimmer 1.4s linear infinite' },
    },
  },
  plugins: [],
}
