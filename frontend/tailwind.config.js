/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      colors: {
        navy: {
          950: "#050c1d",
          900: "#0a1630",
          800: "#102347",
          700: "#183366",
        },
        electric: {
          400: "#3b82f6",
          500: "#0066ff",
          600: "#0052cc",
        },
        brand: {
          blue: "#0066ff",
          orange: "#f97316",
        },
      },
    },
  },
  plugins: [],
};
