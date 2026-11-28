/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        betf4: {
          blue: '#0017CB',
          blueDark: '#0102A6',
          navy: '#071B31',
          green: '#007A14',
          greenBright: '#00A96E',
          yellow: '#FFD51E',
          yellowDeep: '#FCCB24',
          surface: '#F3F7FC',
          surfaceAlt: '#EAF1FF',
          border: '#E3ECF7',
        },
        brand: {
          50: '#EAF1FF',
          400: '#3B5BFF',
          500: '#0017CB',
          600: '#0102A6',
        },
      },
      boxShadow: {
        betf4: '0 10px 30px rgba(7, 27, 49, 0.08)',
        'betf4-lg': '0 24px 48px rgba(7, 27, 49, 0.16)',
      },
    },
  },
  plugins: [],
};
