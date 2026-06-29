import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--palette-bg) / <alpha-value>)",
        ink: "rgb(var(--palette-dark) / <alpha-value>)",
        clay: "rgb(var(--palette-primary) / <alpha-value>)",
        pine: "rgb(var(--palette-accent) / <alpha-value>)",
        sand: "rgb(var(--palette-sand) / <alpha-value>)",
        mist: "rgb(var(--palette-mist) / <alpha-value>)",
      },
      boxShadow: {
        panel: "0 18px 60px rgba(57, 33, 16, 0.08)",
      },
      borderRadius: {
        xl2: "1.5rem",
      },
    },
  },
  plugins: [],
};

export default config;

