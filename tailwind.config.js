/** @type {import('tailwindcss').Config} */
module.exports = {
  // Modo oscuro suave, por clase: lo activa el botón Sol/Luna de la app.
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
