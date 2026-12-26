/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: '#F8F5EF',
        cream: {
          DEFAULT: '#F1E9DF',
          soft: '#F4ECE3',
          dark: '#E8DED2',
        },
        champagne: {
          DEFAULT: '#E6D3BF',
          light: '#EFE2D3',
          dark: '#D8C0A8',
        },
        taupe: {
          DEFAULT: '#B9A18A',
          light: '#CBB7A3',
          dark: '#9E856E',
        },
        charcoal: {
          DEFAULT: '#252321',
          light: '#3C3835',
          muted: '#625C56',
        },
        gold: {
          DEFAULT: '#C9A879',
          light: '#E0CCA9',
          dark: '#A68755',
        },
        softwhite: '#FFFFFF',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Manrope', 'sans-serif'],
        serif: ['Source Serif 4', 'Cormorant Garamond', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'IBM Plex Mono', 'monospace'],
      },
      boxShadow: {
        'luxury-sm': '0 4px 16px -2px rgba(37, 35, 33, 0.04), 0 2px 6px -1px rgba(37, 35, 33, 0.02)',
        'luxury': '0 16px 36px -6px rgba(37, 35, 33, 0.06), 0 4px 12px -2px rgba(37, 35, 33, 0.03)',
        'luxury-lg': '0 24px 50px -10px rgba(37, 35, 33, 0.09), 0 8px 20px -4px rgba(37, 35, 33, 0.04)',
      }
    },
  },
  plugins: [],
}
