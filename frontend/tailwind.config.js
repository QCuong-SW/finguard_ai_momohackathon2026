/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
      },
      colors: {
        finguard: {
          canvas: '#F7F8FA',
          paper: '#FFFFFF',
          ink: '#121826',
          muted: '#526077',
          plum: '#A50064',
          plumHover: '#8A0054',
          plumWash: '#FDF2F7',
          safe: '#0F766E',
          safeWash: '#EFFAF8',
          alert: '#C81E3A',
          alertWash: '#FEF2F4',
          warn: '#B45309',
          warnWash: '#FFFBEB',
          border: '#E4E8EF',
        },
      },
    },
  },
  plugins: [],
};
