import React from "react";
import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { FONTS } from "../theme";
import Poster from "./Poster";
import { Tag } from "./ui";

export default function MovieCard({ movie, shows = movie.showtimes, onPress }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${movie.title}, ${movie.formats.join(", ")}`}
      testID={`movie-${movie.id}`}
      onPress={() => onPress()}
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
          {movie.age ? <Tag label={movie.age} color={colors.text} /> : null}
          <Tag label={movie.genre} color={colors.blue} />
        </View>
        {movie.rating ? (
          <View style={{ position: "absolute", top: 14, right: 14 }}>
            <Tag label={`★ ${movie.rating}`} color={colors.gold} />
          </View>
        ) : null}
      </View>
      <View style={{ padding: 18, borderTopWidth: 2, borderTopColor: colors.accent }}>
        <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 24, letterSpacing: 0.5, textTransform: "uppercase" }}>
          {movie.title}
        </Text>
        <Text numberOfLines={2} style={{ color: colors.muted, fontSize: 13, marginTop: 6, lineHeight: 19 }}>
          {movie.desc}
        </Text>
        {movie.duration ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>{movie.duration} min</Text> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          {shows.map((s) => (
            <Pressable
              key={`${s.time}-${s.hall}`}
              accessibilityRole="button"
              accessibilityLabel={`${movie.title}, ${s.time} ${s.format} sala ${s.hall}`}
              onPress={() => onPress(s)}
              style={{ backgroundColor: colors.elevated, borderWidth: 1, borderColor: "rgba(255,102,0,0.5)", borderRadius: 6, paddingVertical: 5, paddingHorizontal: 10 }}
            >
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12 }}>{s.time} <Text style={{ color: colors.accent, fontSize: 11, fontWeight: "800" }}>{s.format}</Text></Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Pressable>
  );
}
