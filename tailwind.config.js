/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          ink: "var(--ink)",
          deep: "#000000",
          mid: "var(--accent)",
          bright: "var(--accent)",
          mint: "var(--card)",
          mist: "var(--bg)",
          foam: "var(--input)",
          line: "var(--line)",
          muted: "var(--muted)",
          gold: "#FFD60A",
          sun: "#FFD60A",
          coral: "#FF3B30",
          peach: "rgba(255, 159, 10, 0.16)",
          lilac: "rgba(191, 90, 242, 0.18)"
        }
      },
      boxShadow: {
        soft: "0 10px 30px -14px rgba(0, 0, 0, 0.6)",
        lift: "0 22px 44px -22px rgba(0, 0, 0, 0.8)"
      }
    }
  },
  plugins: []
};
