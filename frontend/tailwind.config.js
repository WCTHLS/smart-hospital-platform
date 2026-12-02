import colors from "tailwindcss/colors";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#eef5fc",
        muted: "#b9cbe2",
        dim: "#82a0c2",
        cyan: { ...colors.cyan, DEFAULT: "#2564cf" },
        blue: { ...colors.blue, DEFAULT: "#14213d" },
        violet: { ...colors.violet, DEFAULT: "#1a4fb4" },
        pink: { ...colors.pink, DEFAULT: "#f472b6" },
        mint: "#4ade80",
        amber: { ...colors.amber, DEFAULT: "#fbbf24" },
        danger: "#fb6f6f",
      },
      fontFamily: {
        sans: ["var(--font-ui)"],
        mono: ["Cascadia Code", "Consolas", "Menlo", "monospace"],
      },
      fontWeight: {
        extrabold: "700",
        black: "700",
      },
    },
  },
  plugins: [],
};
