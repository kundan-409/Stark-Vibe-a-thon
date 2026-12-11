import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#F7F3EE",
        ink: "#221D18",
        muted: "#6E655C",
        line: "#E7DFD5",
        brand: { DEFAULT: "#E0531F", dark: "#B83F12", soft: "#FDEEE6" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "var(--font-deva)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(34,29,24,0.04), 0 2px 8px rgba(34,29,24,0.04)",
        lift: "0 10px 30px -10px rgba(34,29,24,0.25)",
      },
      keyframes: {
        up: { from: { transform: "translateY(16px)", opacity: "0" }, to: { transform: "none", opacity: "1" } },
        fade: { from: { opacity: "0" }, to: { opacity: "1" } },
        pulseDot: { "0%,100%": { opacity: "1" }, "50%": { opacity: ".35" } },
      },
      animation: {
        up: "up .22s ease-out",
        fade: "fade .2s ease-out",
        pulseDot: "pulseDot 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
