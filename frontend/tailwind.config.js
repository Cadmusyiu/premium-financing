/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Warm wine/burgundy primary — the insurance dashboard's brand colour.
        // Kept under the `navy` key so all existing navy-* classes repaint globally.
        navy: {
          900: "#4a0f1c",
          800: "#6d1530",
          700: "#8c1c45",
        },
        positive: "#0f9d58",
        negative: "#d93025",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};
