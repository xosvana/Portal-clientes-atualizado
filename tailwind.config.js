/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        vic: {
          verde: '#cfd53f',
          cinza: '#efefef',
          preto: '#1d1d1b',
          rosa: '#ba327f',
          azul: '#0025ff',
          amarelo: '#e2e28e',
          roxo: '#7b3fe4',
          laranja: '#e8652b',
          darkgreen: '#3e8e41',
          teal: '#00a99d',
        }
      },
      fontFamily: {
        display: ['"Archivo Black"', 'system-ui', 'sans-serif'],
        sans: ['Poppins', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
