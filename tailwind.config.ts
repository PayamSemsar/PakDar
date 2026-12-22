import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Vazirmatn", "Tahoma", "Segoe UI", "sans-serif"],
      },
      colors: {
        brand: {
          50: "#eef6ff",
          100: "#d9eaff",
          200: "#bcdcff",
          300: "#8ec7ff",
          400: "#59a8ff",
          500: "#3386fb",
          600: "#1d66f0",
          700: "#1550dc",
          800: "#1743b2",
          900: "#193c8c",
          950: "#142655",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,42,86,.06), 0 8px 24px -12px rgba(16,42,86,.18)",
      },
    },
  },
  plugins: [],
};

export default config;
