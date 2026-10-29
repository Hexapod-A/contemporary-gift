import type { Config } from "tailwindcss";

// Brand colours taken from the old Contemporary Gift grocery site. Change them here and
// the whole site follows.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        pink: { DEFAULT: "#e0457b", dark: "#c2306a", soft: "#f6c9d8", cream: "#fbeee8" },
        logo: { blue: "#1f4f8f" },
        forest: { DEFAULT: "#1d4a2c", light: "#2f6b3f" }, // headings
        price: "#3f8a35",
        slate: { nav: "#34454a" }, // desktop nav bar
        lime: { DEFAULT: "#bfcc2e", dark: "#a8b421" }, // category button, back-to-top
        indigo: { footer: "#2a2563", deep: "#211d50" }, // footer
        cream: { DEFAULT: "#f8f0e5", bar: "#f7efe2" },
        ink: "#1b1b1b",
        muted: "#6b6b6b",
        line: "#ececec",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        serif: ["var(--font-playfair)", "Georgia", "serif"],
        script: ["Greatest Richmond", "cursive"],
        display: ["var(--font-cinzel)", "Georgia", "serif"],
      },
      maxWidth: { site: "1290px" },
      boxShadow: { card: "0 6px 24px rgba(0,0,0,.06)" },
    },
  },
  plugins: [],
};
export default config;
