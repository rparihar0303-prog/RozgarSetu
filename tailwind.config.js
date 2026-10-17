/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: { navy: '#17365D', blue: '#2563EB', teal: '#0F9D78', ink: '#172033', mist: '#F7F9FC', muted: '#64748B', amber: '#F59E0B' },
      fontFamily: { display: ['Manrope', 'sans-serif'], sans: ['DM Sans', 'sans-serif'] },
    },
  },
  plugins: [],
};
