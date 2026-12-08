/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // The PimKart logo's two colours: navy "Pim" and orange "Kart". The
      // orange scale is built around the logo orange (500), so every orange-*
      // class in the app matches the logo and the website.
      colors: {
        navy: { DEFAULT: "#0b1f5c", 50: "#eef1fa", 100: "#d5dcf0", 600: "#0b1f5c", 700: "#08174a", 800: "#061238" },
        orange: {
          50: "#fff4ec", 100: "#ffe5d1", 200: "#fec8a3", 300: "#fda56b", 400: "#fb8436",
          500: "#f96a0b", 600: "#e05a05", 700: "#b94606", 800: "#93380c", 900: "#77300d",
        },
      },
    },
  },
  plugins: [],
};
