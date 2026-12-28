/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/app/**/*.{ts,tsx}', './src/modules/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        nb: {
          yellow: '#FFEB3B',
          red: '#FF5252',
          blue: '#2196F3',
          black: '#000000',
          green: '#4CAF50',
          orange: '#FF9800',
          paper: '#FFFBEB',
        },
        ubsi: {
          50: '#FFFBEB',
          100: '#FFEB3B',
          200: '#000000',
          500: '#2196F3',
          600: '#000000',
          700: '#000000',
          800: '#000000',
          900: '#000000',
        },
        ubsiRed: {
          500: '#FF5252',
          600: '#FF5252',
        },
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
