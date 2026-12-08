import React, { useState } from "react";
import { FlatList, ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Text } from "../../components/T";
import { useApp } from "../../context/AppContext";
import { GENRES } from "../../lib/movies";
import { FONTS } from "../../theme";
import { Chip } from "../../components/ui";
import MovieCard from "../../components/MovieCard";

export default function ProgramScreen() {
  const { colors, movies: allMovies } = useApp();
  const router = useRouter();
  const [genre, setGenre] = useState("all");
  const movies = genre === "all" ? allMovies : allMovies.filter((m) => m.genre === genre);

  return (
    <FlatList
      data={movies}
      keyExtractor={(m) => String(m.id)}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      ListHeaderComponent={
        <View style={{ marginBottom: 14 }}>
          <LinearGradient
            colors={["rgba(255,102,0,0.28)", "rgba(0,210,255,0.08)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 16, padding: 20, borderWidth: 1, borderColor: colors.border, marginBottom: 16 }}
          >
            <Text style={{ color: colors.blue, fontFamily: FONTS.black, fontSize: 11, letterSpacing: 2 }}>
              CORPUL N · UNIVERSITATEA TRANSILVANIA
            </Text>
            <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 40, lineHeight: 44, letterSpacing: 2, marginTop: 6 }}>
              FILMELE <Text style={{ color: colors.accent, fontFamily: FONTS.heading, fontSize: 40 }}>ZILEI</Text>
            </Text>
            <Text style={{ color: colors.muted, marginTop: 6, fontSize: 13 }}>
              Alege proiecția, locurile și intră cu codul QR.
            </Text>
          </LinearGradient>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {GENRES.map((g) => (
              <Chip key={g.id} label={g.label} selected={genre === g.id} onPress={() => setGenre(g.id)} />
            ))}
          </ScrollView>
        </View>
      }
      renderItem={({ item }) => <MovieCard movie={item} onPress={() => router.push(`/film/${item.id}`)} />}
    />
  );
}
