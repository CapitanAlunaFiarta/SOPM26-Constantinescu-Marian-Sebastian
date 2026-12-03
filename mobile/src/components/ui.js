import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { FONTS } from "../theme";

export function Button({ title, onPress, kind = "primary", disabled, testID }) {
  const { colors } = useApp();
  const primary = kind === "primary";
  const danger = kind === "danger";
  const label = (
    <Text
      style={{
        color: primary ? colors.onAccent : danger ? colors.bad : colors.text,
        fontFamily: FONTS.black,
        fontSize: 13,
        letterSpacing: 1.2,
        textTransform: "uppercase",
        textAlign: "center"
      }}
    >
      {title}
    </Text>
  );
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.buttonShell,
        primary && { shadowColor: colors.accent, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
        { opacity: disabled ? 0.45 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }
      ]}
    >
      {primary ? (
        <LinearGradient colors={[colors.accent, colors.accent2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.buttonInner}>
          {label}
        </LinearGradient>
      ) : (
        <View style={[styles.buttonInner, { borderWidth: 1.5, borderColor: danger ? colors.bad : colors.chipBorder, backgroundColor: colors.chipBg }]}>
          {label}
        </View>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.chipBg,
          borderColor: selected ? colors.accent : colors.chipBorder
        },
        selected && { shadowColor: colors.accent, shadowOpacity: 0.6, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 6 }
      ]}
    >
      <Text style={{ color: selected ? "#000000" : colors.text, fontFamily: FONTS.headingMd, letterSpacing: 1.2, fontSize: 14 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Card({ children, style }) {
  const { colors } = useApp();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, shadowColor: "#000000", shadowOpacity: colors.mode === "dark" ? 0.5 : 0.08 },
        style
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ children }) {
  const { colors } = useApp();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
      <View style={{ width: 4, height: 20, borderRadius: 2, backgroundColor: colors.accent, marginRight: 10 }} />
      <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 18, letterSpacing: 1.5, textTransform: "uppercase" }}>
        {children}
      </Text>
    </View>
  );
}

export function Tag({ label, color, textColor, filled }) {
  return (
    <View
      style={{
        alignSelf: "flex-start",
        borderRadius: 4,
        paddingVertical: 3,
        paddingHorizontal: 9,
        borderWidth: filled ? 0 : 1,
        borderColor: color,
        backgroundColor: filled ? color : "rgba(7,7,9,0.88)"
      }}
    >
      <Text style={{ color: textColor || color, fontFamily: filled ? FONTS.heading : FONTS.black, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase" }}>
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

const styles = StyleSheet.create({
  buttonShell: { borderRadius: 8 },
  buttonInner: { borderRadius: 8, paddingVertical: 14, paddingHorizontal: 18, alignItems: "center", justifyContent: "center" },
  chip: { borderWidth: 1, borderRadius: 6, paddingVertical: 8, paddingHorizontal: 14, marginRight: 8 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 14, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 }
});
