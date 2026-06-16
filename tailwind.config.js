/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
        mono: ["JetBrains Mono", "Cascadia Code", "ui-monospace", "monospace"]
      },
      colors: {
        ink: "#161513",
        paper: "#f7f4ee",
        panel: "#fffdf8",
        line: "#ded8cd",
        steel: "#425466",
        moss: "#536b4f",
        coral: "#b85b49",
        gold: "#a37b32"
      }
    }
  },
  plugins: []
};
