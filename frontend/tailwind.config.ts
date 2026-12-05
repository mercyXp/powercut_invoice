import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0B0B0D",
          dark: "#141418",
        },
        midnight: {
          DEFAULT: "#0B0B0D",
          surface: "#141418",
        },
        brand: {
          blue: "#2563EB",
          orange: "#FF7900",
        },
        surface: {
          bg: "#F4F4F5",
          card: "#FFFFFF",
          border: "#E4E4E7",
        },
        ink: {
          DEFAULT: "#0B0B0D",
          muted: "#71717A",
        },
        status: {
          success: "#16A34A",
          warning: "#F59E0B",
          danger: "#DC2626",
          info: "#2563EB",
        },
        canvas: {
          black: "rgb(var(--pc-black) / <alpha-value>)",
          white: "rgb(var(--pc-white) / <alpha-value>)",
        },
        electric: {
          DEFAULT: "rgb(var(--pc-orange) / <alpha-value>)",
          hover: "rgb(var(--pc-orange-hover) / <alpha-value>)",
          ink: "rgb(var(--pc-orange-ink) / <alpha-value>)",
          soft: "rgb(var(--pc-orange-soft) / <alpha-value>)",
        },
        sun: {
          DEFAULT: "rgb(var(--pc-yellow) / <alpha-value>)",
          soft: "rgb(var(--pc-yellow-soft) / <alpha-value>)",
          deep: "rgb(var(--pc-yellow-deep) / <alpha-value>)",
        },
        mist: "rgb(var(--pc-muted) / <alpha-value>)",
        ash: "rgb(var(--pc-on-dark-muted) / <alpha-value>)",
        line: "rgb(var(--pc-line) / <alpha-value>)",
      },
      boxShadow: {
        lift: "0 18px 44px -26px rgb(var(--pc-orange) / 0.7)",
        card: "0 14px 34px -22px rgb(var(--pc-black) / 0.28)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
