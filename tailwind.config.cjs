/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/app/**/*.{ts,tsx}', './src/modules/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ubsi: {
          50: '#f0f0f8',
          100: '#dcdcef',
          200: '#b8b8df',
          500: '#1f1466',
          600: '#0b023e',
          700: '#08012e',
          800: '#050120',
          900: '#030014',
        },
        ubsiRed: {
          500: '#df0b2b',
          600: '#c40925',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
