import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: { navy: { 900: "#0b1730", 800: "#12224a" }, brand: { 500: "#2563eb", 600: "#1d4ed8" } } } },
  plugins: [],
} satisfies Config;
