/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          ink: "#0F3D33",
          deep: "#0A2E26",
          mid: "#1B9E62",
          bright: "#22B573",
          mint: "#FFF8EF",
          mist: "#FFFCF6",
          foam: "#E3F3E8",
          line: "#EFE4D2",
          muted: "#6B7F73",
          gold: "#E0A526",
          sun: "#FFC857",
          coral: "#FF7A59",
          peach: "#FFE6D3",
          lilac: "#EEE8FF"
        }
      },
      boxShadow: {
        soft: "0 10px 30px -14px rgba(15, 61, 51, 0.25)",
        lift: "0 22px 44px -22px rgba(15, 61, 51, 0.45)"
      }
    }
  },
  plugins: []
};
