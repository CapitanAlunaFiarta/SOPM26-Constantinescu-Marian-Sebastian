import { Platform } from "react-native";

export const FONTS = {
  heading: "Montserrat_800ExtraBold",
  headingMd: "Montserrat_700Bold",
  body: "Montserrat_500Medium",
  bodyBold: "Montserrat_700Bold",
  black: "Montserrat_800ExtraBold",
  mono: Platform.select({ ios: "Menlo", default: "monospace" })
};

export const PALETTES = {
  dark: {
    mode: "dark", bg: "#000000", card: "#121212", elevated: "#1a1a1a", inset: "#000000",
    border: "#262626", borderStrong: "#3a3a3a", text: "#fffdfd", soft: "#e4e2e2", muted: "#a3a3a3",
    accent: "#ff751f", accentText: "#ff751f", onAccent: "#000000", ok: "#34d399", bad: "#ff5a52",
    chipBg: "#000000", chipBorder: "#262626"
  },
  light: {
    mode: "light", bg: "#f5f4f3", card: "#ffffff", elevated: "#f1f0ef", inset: "#ffffff",
    border: "#dddad8", borderStrong: "#b9b5b2", text: "#141414", soft: "#2b2b2b", muted: "#5f5c5a",
    accent: "#ff751f", accentText: "#b84b07", onAccent: "#000000", ok: "#15803d", bad: "#c0271f",
    chipBg: "#ffffff", chipBorder: "#dddad8"
  }
};
