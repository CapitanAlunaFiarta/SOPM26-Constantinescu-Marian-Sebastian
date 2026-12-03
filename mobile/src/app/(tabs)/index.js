import React, { useState } from "react";
import { FlatList, Image, Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useApp } from "../../context/AppContext";
import { GENRES, MOVIES_DATA } from "../../lib/movies";
import { Button, Card, Chip } from "../../components/ui";
import Poster from "../../components/Poster";

export default function ProgramScreen() {
  const { colors, toggleTheme } = useApp();
  const router = useRouter();
  const [genre, setGenre] = useState("all");
  const movies = genre === "all" ? MOVIES_DATA : MOVIES_DATA.filter((m) => m.genre === genre);

  return (
    <FlatList
      data={movies}
      keyExtractor={(m) => String(m.id)}
      contentContainerStyle={{ padding: 16 }}
      ListHeaderComponent={
        <View style={{ marginBottom: 12 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {GENRES.map((g) => (
              <Chip key={g.id} label={g.label} selected={genre === g.id} onPress={() => setGenre(g.id)} />
            ))}
          </ScrollView>
          <View style={{ marginTop: 12, alignSelf: "flex-start" }}>
            <Button title={colors.mode === "dark" ? "☀️ Temă luminoasă" : "🌙 Temă întunecată"} kind="outline" onPress={toggleTheme} />
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" testID={`movie-${item.id}`} onPress={() => router.push(`/film/${item.id}`)}>
          <Card style={{ flexDirection: "row", gap: 12 }}>
            <Poster movie={item} style={{ width: 90, height: 135, borderRadius: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>{item.title}</Text>
              <Text style={{ color: colors.accent, fontWeight: "700", marginTop: 2 }}>
                {item.format} • ⭐ {item.rating}
              </Text>
              <Text numberOfLines={3} style={{ color: colors.muted, marginTop: 6 }}>{item.desc}</Text>
              <Text style={{ color: colors.text, marginTop: 6 }}>{item.times.join("  ·  ")}</Text>
            </View>
          </Card>
        </Pressable>
      )}
    />
  );
}
