/** @type {import('tailwindcss').Config} */
// Antes se cargaba Tailwind desde cdn.tailwindcss.com y se compilaba en el
// navegador en cada visita. Ahora se compila una sola vez en `vite build`.
export default {
  content: [
    './index.html',
    './*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './features/**/*.{ts,tsx}',
    './hooks/**/*.{ts,tsx}',
    './scoring/**/*.ts',
    './utils/**/*.ts',
    './custom_services/**/*.ts',
    './data/**/*.ts',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        imss: {
          green: '#137759',
          gold: '#B38E5D',
        },
        clinical: {
          navy: '#1e3a8a',
          red: '#b91c1c',
          bg: '#f8fafc',
        },
      },
    },
  },
  plugins: [],
};
