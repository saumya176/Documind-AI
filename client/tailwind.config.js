/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F7F4FE',
          100: '#F3EEFF',
          200: '#E4D8FF',
          300: '#CEB9FE',
          400: '#A482FC',
          500: '#7047EB',
          600: '#5835C9',
          700: '#4627A8',
          800: '#351C83',
          900: '#261361',
          coral: '#FF8A78',
          coralHover: '#F27663',
          bg: '#FCFBFF',
          border: '#E9E4F2',
          text: '#211B32',
          muted: '#716B80',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'soft-sm': '0 2px 8px -1px rgba(112, 71, 235, 0.06), 0 1px 3px -1px rgba(33, 27, 50, 0.04)',
        'soft': '0 6px 24px -2px rgba(112, 71, 235, 0.08), 0 2px 8px -1px rgba(33, 27, 50, 0.04)',
        'soft-lg': '0 16px 40px -4px rgba(112, 71, 235, 0.12), 0 6px 16px -2px rgba(33, 27, 50, 0.05)',
        'soft-xl': '0 24px 60px -8px rgba(112, 71, 235, 0.16), 0 10px 24px -4px rgba(33, 27, 50, 0.06)',
      },
    },
  },
  plugins: [],
};
