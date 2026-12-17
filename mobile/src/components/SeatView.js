import React from "react";
import { Image, Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { viewAngle } from "../lib/catalog";
import { FONTS } from "../theme";

export function sideText(side) {
  if (side === 0) return "drept în față";
  return `${Math.abs(side)}° spre ${side < 0 ? "stânga" : "dreapta"}`;
}

export default function SeatView({ hall, seatId, poster, onPickBest, note }) {
  const { colors } = useApp();
  const view = seatId ? viewAngle(hall, seatId) : null;
  const [, row, number] = /^R(\d+)L(\d+)$/.exec(seatId || "") || [];
  const transform = view
    ? [{ perspective: 520 }, { translateX: view.side * 2.4 }, { rotateY: `${view.side}deg` }, { scale: Math.min(1.15, Math.max(0.35, view.field / 100)) }]
    : [{ scale: 0.8 }];

  return (
    <View accessibilityLabel="Unghiul de vizionare" style={{ marginBottom: 16 }}>
      <View style={{ height: 170, borderRadius: 12, backgroundColor: "#050506", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {poster ? (
          <Image testID="view-screen" source={{ uri: poster }} resizeMode="cover" style={{ width: "86%", aspectRatio: 2.39, borderRadius: 4, transform }} />
        ) : (
          <View testID="view-screen" style={{ width: "86%", aspectRatio: 2.39, borderRadius: 4, backgroundColor: "#f4f2ef", transform }} />
        )}
      </View>
      <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 17, marginTop: 12 }}>Ce vezi de pe locul tău</Text>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.muted, marginTop: 4, lineHeight: 20 }}>
        {view
          ? `De pe rândul ${row}, locul ${number}: ecranul e la aproximativ ${view.distance} m, ${sideText(view.side)}, și îți ocupă ${view.field}° din privire.`
          : "Alege un loc ca să vezi cum se vede ecranul de acolo, sau lasă AI-ul să aleagă."}
      </Text>
      <Pressable
        testID="ai-seats"
        accessibilityRole="button"
        accessibilityLabel="Alege locurile ideale (AI)"
        onPress={onPickBest}
        style={({ pressed }) => ({ marginTop: 12, alignSelf: "flex-start", opacity: pressed ? 0.85 : 1, shadowColor: "#00d2ff", shadowOpacity: 0.5, shadowRadius: 12, elevation: 6 })}
      >
        <LinearGradient colors={["#00d2ff", "#7928ca"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 30, paddingVertical: 11, paddingHorizontal: 22 }}>
          <Text style={{ color: "#ffffff", fontWeight: "800", fontSize: 13 }}>✨ Alege locurile ideale (AI)</Text>
        </LinearGradient>
      </Pressable>
      {note ? <Text style={{ color: colors.accentText, marginTop: 10, fontWeight: "600", lineHeight: 19 }}>{note}</Text> : null}
    </View>
  );
}
