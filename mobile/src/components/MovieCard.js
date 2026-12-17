import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { FONTS } from "../theme";
import Poster from "./Poster";
import { Tag } from "./ui";

const POSTER_FRAME = {
  borderRadius: 12,
  overflow: "hidden",
  backgroundColor: "#000000",
  borderWidth: 1,
  borderColor: "rgba(59,130,246,0.25)",
  shadowColor: "#2563eb",
  shadowOpacity: 0.45,
  shadowRadius: 11,
  shadowOffset: { width: 0, height: 0 },
  elevation: 6
};

export default function MovieCard({ movie, shows = movie.showtimes, onPress }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${movie.title}, ${movie.formats.join(", ")}`}
      testID={`movie-${movie.id}`}
      onPress={() => onPress()}
      style={({ pressed }) => ({
        flex: 1,
        maxWidth: "50%",
        marginBottom: 12,
        padding: 10,
        borderRadius: 16,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: pressed ? colors.accent : colors.border
      })}
    >
      <View style={POSTER_FRAME}>
        <Poster movie={movie} style={{ width: "100%", aspectRatio: 2 / 3 }} />
        {movie.age ? <View style={{ position: "absolute", top: 8, left: 8 }}><Tag label={movie.age} kind="overlay" mono /></View> : null}
        {movie.rating ? <View style={{ position: "absolute", top: 8, right: 8 }}><Tag label={String(movie.rating)} kind="overlay" mono /></View> : null}
      </View>
      <Text numberOfLines={2} style={{ color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 14.5, lineHeight: 19, marginTop: 14 }}>{movie.title}</Text>
      <Text numberOfLines={2} style={{ color: colors.muted, fontSize: 11.5, lineHeight: 16, marginTop: 3, marginBottom: 12 }}>
        {movie.genre}{movie.duration ? ` · ${movie.duration} min` : ""}
      </Text>
      <View style={{ gap: 6, marginTop: "auto" }}>
        {shows.map((s) => (
          <Pressable
            key={`${s.time}-${s.hall}`}
            accessibilityRole="button"
            accessibilityLabel={`${movie.title}, ${s.time} ${s.format} sala ${s.hall}`}
            onPress={() => onPress(s)}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 7, paddingHorizontal: 9, borderRadius: 8, borderWidth: 1, borderColor: pressed ? colors.accent : colors.border, backgroundColor: colors.inset })}
          >
            <Text style={{ color: colors.text, fontFamily: FONTS.mono, fontWeight: "700", fontSize: 13 }}>{s.time}</Text>
            <Text style={{ color: colors.muted, fontFamily: FONTS.mono, fontSize: 10.5 }}>{s.format} · S{s.hall}</Text>
          </Pressable>
        ))}
      </View>
    </Pressable>
  );
}
