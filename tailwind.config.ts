import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        mono: ["Cascadia Code", "Consolas", "ui-monospace", "monospace"],
      },
      colors: {
        civic: {
          canvas: "#F6F7F5",
          surface: "#FFFFFF",
          border: "#E2E5E1",
          ink: "#14202E",
          muted: "#52606D",
          cobalt: "#0F52BA",
        },
      },
    },
  },
  plugins: [],
};

export default config;
