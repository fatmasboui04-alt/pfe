/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: "#0D0D0D",
        card: "#1A1A1A",
        primary: "#00D54B",
        text: "#FFFFFF",
        muted: "#A0A0A0",
        danger: "#FF4D4D",
        border: "#262626",
      },
    },
  },
  plugins: [],
};
