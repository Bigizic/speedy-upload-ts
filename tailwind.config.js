/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,js}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "system-ui",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      colors: {
        speedy: {
          dark: "#0b1220",
          panel: "#111827",
          accent: "#34d399",
          muted: "#94a3b8",
        },
      },
    },
  },
  plugins: [],
};
