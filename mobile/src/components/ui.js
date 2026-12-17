import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { FONTS } from "../theme";

export function Button({ title, onPress, kind = "primary", disabled, testID }) {
  const { colors } = useApp();
  const primary = kind === "primary";
  const danger = kind === "danger";
  const overlay = kind === "overlay";
  const off = disabled && primary;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 22,
        borderRadius: 8,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: off ? colors.elevated : primary ? (pressed ? "#e56312" : colors.accent) : "transparent",
        borderColor: off ? colors.border : primary ? colors.accent : danger ? colors.bad : pressed ? colors.accent : overlay ? "rgba(255,255,255,0.45)" : colors.borderStrong,
        opacity: disabled && !primary ? 0.5 : 1
      })}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          color: off ? colors.muted : primary ? colors.onAccent : danger ? colors.bad : overlay ? "#fffdfd" : colors.text,
          fontFamily: primary ? FONTS.black : FONTS.bodyBold,
          fontSize: 13,
          letterSpacing: 0.6,
          textTransform: "uppercase",
          textAlign: "center"
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, mono }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 40,
        justifyContent: "center",
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: 15,
        marginRight: 8,
        backgroundColor: selected ? colors.accent : colors.inset,
        borderColor: selected || pressed ? colors.accent : colors.border
      })}
    >
      <Text style={{ color: selected ? colors.onAccent : colors.soft, fontFamily: mono ? FONTS.mono : selected ? FONTS.black : FONTS.bodyBold, fontWeight: mono ? "700" : undefined, fontSize: 12.5 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Card({ children, style }) {
  const { colors } = useApp();
  return <View style={[{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 14 }, style]}>{children}</View>;
}

export function SectionTitle({ children, right }) {
  const { colors } = useApp();
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 }}>
      <Text accessibilityRole="header" style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 21 }}>
        {children}
      </Text>
      {right ? <Text style={{ color: colors.muted, fontFamily: FONTS.mono, fontSize: 12.5 }}>{right}</Text> : null}
    </View>
  );
}

export function FieldLabel({ children }) {
  const { colors } = useApp();
  return <Text style={{ color: colors.muted, fontFamily: FONTS.bodyBold, fontSize: 11, letterSpacing: 1.1, textTransform: "uppercase", marginBottom: 8 }}>{children}</Text>;
}

const TAG_LOOK = {
  orange: (c) => ({ bg: c.accent, border: c.accent, text: c.onAccent }),
  dark: (c) => ({ bg: c.elevated, border: c.border, text: c.soft }),
  overlay: () => ({ bg: "rgba(0,0,0,0.82)", border: "rgba(0,0,0,0.82)", text: "#fffdfd" }),
  plain: () => ({ bg: "rgba(0,0,0,0.6)", border: "rgba(255,255,255,0.28)", text: "#fffdfd" })
};

export function Tag({ label, kind = "dark", mono }) {
  const { colors } = useApp();
  const look = TAG_LOOK[kind](colors);
  return (
    <View style={{ alignSelf: "flex-start", borderRadius: 6, borderWidth: 1, paddingVertical: 4, paddingHorizontal: 10, backgroundColor: look.bg, borderColor: look.border }}>
      <Text style={{ color: look.text, fontFamily: mono ? FONTS.mono : FONTS.bodyBold, fontWeight: mono ? "700" : undefined, fontSize: 11, letterSpacing: mono ? 0 : 0.55, textTransform: "uppercase" }}>
        {label}
      </Text>
    </View>
  );
}

export function StatusNote({ note }) {
  const { colors } = useApp();
  if (!note) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={{ color: note.ok ? colors.ok : colors.bad, marginTop: 8, fontSize: 13 }}>
      {note.text}
    </Text>
  );
}
