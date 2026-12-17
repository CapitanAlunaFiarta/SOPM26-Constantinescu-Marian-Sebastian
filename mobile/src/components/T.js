import React from "react";
import { StyleSheet, Text as RNText } from "react-native";
import { FONTS } from "../theme";

export function Text({ style, ...props }) {
  const { fontWeight, fontFamily, ...rest } = StyleSheet.flatten(style) || {};
  const weight = fontWeight === "bold" ? 700 : Number(fontWeight) || 400;
  const family = fontFamily || (weight >= 800 ? FONTS.black : weight >= 600 ? FONTS.bodyBold : FONTS.body);
  const systemWeight = family === FONTS.mono && fontWeight ? { fontWeight } : null;
  return <RNText {...props} style={[rest, { fontFamily: family }, systemWeight]} />;
}
