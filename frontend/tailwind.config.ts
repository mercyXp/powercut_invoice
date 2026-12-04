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
