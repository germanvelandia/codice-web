/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // Paleta institucional nueva — se redefinen los mismos nombres que
      // ya se usaban en toda la app ("violet", "amber"), así TODO el
      // código existente cambia de color solo, sin tocar archivo por
      // archivo. "violet" pasa a ser la escala Azul tinta/mariano/cielo,
      // y "amber" (que ya se usaba para monedas/XP/destacados) pasa a
      // ser la escala del Dorado.
      colors: {
        // "violet" lee variables CSS: azul institucional por defecto (portales) y
        // verde Clarity cuando <html> tiene la clase "tema-clarity" (panel docente).
        violet: {
          50: "rgb(var(--v50) / <alpha-value>)",
          100: "rgb(var(--v100) / <alpha-value>)",
          200: "rgb(var(--v200) / <alpha-value>)",
          300: "rgb(var(--v300) / <alpha-value>)",
          400: "rgb(var(--v400) / <alpha-value>)",
          500: "rgb(var(--v500) / <alpha-value>)",
          600: "rgb(var(--v600) / <alpha-value>)",
          700: "rgb(var(--v700) / <alpha-value>)",
          800: "rgb(var(--v800) / <alpha-value>)",
          900: "rgb(var(--v900) / <alpha-value>)",
          950: "rgb(var(--v950) / <alpha-value>)",
        },
        amber: {
          50: "#f9f6ee",
          100: "#f1e7d5",
          200: "#e3d0aa",
          300: "#d4b880",
          400: "#c39b4b",
          500: "#B8892B", // Dorado — semestre completo, mensajes nuevos, rol "(tú)"
          600: "#9c7425",
          700: "#81601e",
          800: "#654b18",
          900: "#4a3711",
        },
        white: "#FBFBFD", // Blanco papel — fondo general de la plataforma
      },
      fontFamily: {
        // Se usan por CSS global en index.css (títulos en serif, cuerpo
        // en Figtree) — estas quedan disponibles además por si se
        // necesita una clase puntual (font-serif / font-sans).
        serif: ["'Source Serif 4'", "Georgia", "serif"],
        sans: ["Figtree", "-apple-system", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};
