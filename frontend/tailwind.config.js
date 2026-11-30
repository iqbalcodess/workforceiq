/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#080d18',
          900: '#0b1220',
          800: '#121c2e',
          700: '#1c2940',
        },
        brand: {
          50: '#eef4ff',
          100: '#dbe7ff',
          500: '#3b6cf0',
          600: '#2f5fe0',
          700: '#2449b6',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.05)',
        modal: '0 24px 70px rgba(15, 23, 42, 0.24)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
