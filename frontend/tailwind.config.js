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
          950: "#070f1e",
          900: "#0c192c",
          800: "#132642",
          700: "#1c365c",
        },
        brand: {
          blue: "#2563eb",
          orange: "#f97316",
        },
      },
    },
  },
  plugins: [],
};
