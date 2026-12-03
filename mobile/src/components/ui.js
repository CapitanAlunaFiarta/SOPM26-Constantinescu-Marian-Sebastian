import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useApp } from "../context/AppContext";

export function Button({ title, onPress, kind = "primary", disabled, testID }) {
  const { colors } = useApp();
  const filled = kind === "primary";
  const danger = kind === "danger";
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: filled ? colors.accent : "transparent",
          borderColor: danger ? colors.bad : filled ? colors.accent : colors.border,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1
        }
      ]}
    >
      <Text style={{ color: filled ? colors.onAccent : danger ? colors.bad : colors.text, fontWeight: "700" }}>
        {title}
      </Text>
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
        { backgroundColor: selected ? colors.accent : colors.card, borderColor: selected ? colors.accent : colors.border }
      ]}
    >
      <Text style={{ color: selected ? colors.onAccent : colors.text, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }) {
  const { colors } = useApp();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

export function StatusNote({ note }) {
  const { colors } = useApp();
  if (!note) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={{ color: note.ok ? colors.ok : colors.bad, marginTop: 8 }}>
      {note.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  button: { borderWidth: 1.5, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center" },
  chip: { borderWidth: 1, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, marginRight: 8 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12 }
});
