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
          ink: "#0C3B2E",
          deep: "#093026",
          mid: "#1B9E62",
          bright: "#22B573",
          mint: "#E9F5EE",
          mist: "#F4FAF6",
          foam: "#DFF1E5",
          line: "#DCEBE1",
          muted: "#5F7D6E",
          gold: "#C9A24A"
        }
      }
    }
  },
  plugins: []
};
