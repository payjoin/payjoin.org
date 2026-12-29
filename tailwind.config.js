// const { fontFamily } = require("tailwindcss/defaultTheme");

/** @type {import('tailwindcss').Config} */
module.exports = {
  corePlugins: {
    preflight: false,
    container: false,
  },
  darkMode: ["class", '[data-theme="dark"]'],
  content: ["./src/**/*.{jsx,tsx,html,md,mdx}"],
  theme: {
    extend: {
      borderRadius: {
        lg: "calc(0.5rem * var(--pj-round))",
      },
      colors: {
        transparent: "transparent",
        current: "currentColor",
        primary: {
          DEFAULT: "#f75394",
        },
        secondary: {
          DEFAULT: "#260a18",
        },
        tertiary: {
          DEFAULT: "#31101f",
        },
        background: "#0f0f0f",
      },
    },
  },
  plugins: [],
};
