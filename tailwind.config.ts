import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        tiktok: { pink: "#fe2c55", cyan: "#25f4ee", dark: "#0f0f14" },
      },
    },
  },
  plugins: [],
};

export default config;
