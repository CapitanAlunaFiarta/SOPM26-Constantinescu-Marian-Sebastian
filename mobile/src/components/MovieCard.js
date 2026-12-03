import React from "react";
import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { FONTS } from "../theme";
import Poster from "./Poster";
import { Tag } from "./ui";

export default function MovieCard({ movie, onPress }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${movie.title}, ${movie.format}`}
      testID={`movie-${movie.id}`}
      onPress={onPress}
      style={({ pressed }) => ({
        marginBottom: 18,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: pressed ? colors.accent : colors.border,
        shadowColor: pressed ? colors.accent : "#000000",
        shadowOpacity: 0.5,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
        elevation: 8,
        transform: [{ scale: pressed ? 0.98 : 1 }]
      })}
    >
      <View>
        <Poster movie={movie} style={{ width: "100%", height: 360 }} />
        <LinearGradient colors={["transparent", "rgba(7,7,9,0.85)"]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120 }} />
        <View style={{ position: "absolute", top: 14, left: 14, gap: 6 }}>
          <Tag label={movie.format} color={colors.accent} textColor="#000000" filled />
          <Tag label={movie.genre} color={colors.blue} />
        </View>
        <View style={{ position: "absolute", top: 14, right: 14 }}>
          <Tag label={`★ ${movie.rating}`} color={colors.gold} />
        </View>
      </View>
      <View style={{ padding: 18, borderTopWidth: 2, borderTopColor: colors.accent }}>
        <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 24, letterSpacing: 0.5, textTransform: "uppercase" }}>
          {movie.title}
        </Text>
        <Text numberOfLines={2} style={{ color: colors.muted, fontSize: 13, marginTop: 6, lineHeight: 19 }}>
          {movie.desc}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          {movie.times.map((t) => (
            <View key={t} style={{ backgroundColor: colors.elevated, borderWidth: 1, borderColor: "rgba(255,102,0,0.5)", borderRadius: 6, paddingVertical: 5, paddingHorizontal: 10 }}>
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12 }}>{t}</Text>
            </View>
          ))}
        </View>
      </View>
    </Pressable>
  );
}
