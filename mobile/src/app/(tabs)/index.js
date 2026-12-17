import React, { useState } from "react";
import { FlatList, ImageBackground, ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Text } from "../../components/T";
import { useApp } from "../../context/AppContext";
import { FORMATS, isShowOpen } from "../../lib/catalog";
import { FONTS } from "../../theme";
import { Button, Card, Chip, FieldLabel, SectionTitle, Tag } from "../../components/ui";
import MovieCard from "../../components/MovieCard";
import DateChips from "../../components/DateChips";
import WheelModal from "../../components/WheelModal";

const HERO_IMAGE = "https://image.tmdb.org/t/p/w780/Ab0xvjvnZIbqKUItfX08jf1qH17.jpg";

function Hero({ movie, onBook, onWheel, wheelToday }) {
  const { colors } = useApp();
  return (
    <ImageBackground
      source={{ uri: HERO_IMAGE }}
      imageStyle={{ borderRadius: 16 }}
      style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: "#000000", overflow: "hidden", marginBottom: 32 }}
    >
      <LinearGradient colors={["rgba(0,0,0,0.55)", "rgba(0,0,0,0.92)"]} style={{ padding: 22, paddingTop: 26 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          <Tag label="Exclusiv în IMAX" kind="orange" />
          <Tag label="Sală 4DX" kind="plain" />
          <Tag label="Sunet 12.1 canale" kind="plain" />
        </View>
        <Text style={{ color: "#fffdfd", fontFamily: FONTS.heading, fontSize: 32, lineHeight: 35 }}>{movie ? movie.title.toUpperCase() : "CINEMA NIII7"}</Text>
        <Text style={{ color: "#d9d7d7", fontSize: 14.5, lineHeight: 23, marginTop: 12, marginBottom: 22 }}>
          Trăiește experiența supremă în Corpul N Brașov. Cel mai mare ecran curbat, efecte ambientale 4DX și fotolii VIP din piele complet rabatabile.
        </Text>
        <View style={{ gap: 12 }}>
          <Button title="Rezervă bilete" onPress={onBook} disabled={!movie} />
          <Button
            testID="open-wheel"
            kind="overlay"
            title={`Roata Norocului${wheelToday ? ` · −${wheelToday.percent}%${wheelToday.used ? " (folosită)" : ""}` : ""}`}
            onPress={onWheel}
          />
        </View>
      </LinearGradient>
    </ImageBackground>
  );
}

export default function ProgramScreen() {
  const { colors, movies: allMovies, now, showDate, setShowDate, wheelToday } = useApp();
  const router = useRouter();
  const [format, setFormat] = useState("all");
  const [wheelOpen, setWheelOpen] = useState(false);
  const movies = allMovies
    .map((m) => ({ ...m, dayShows: m.showtimes.filter((s) => isShowOpen(showDate, s.time, now) && (format === "all" || s.format === format)) }))
    .filter((m) => m.dayShows.length > 0);
  const open = (movie, s) => router.push(s ? `/film/${movie.id}?ora=${s.time}&sala=${s.hall}` : `/film/${movie.id}`);

  return (
    <>
      <FlatList
        data={movies}
        keyExtractor={(m) => String(m.id)}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 6 }}>
            <Hero movie={allMovies[0]} wheelToday={wheelToday} onBook={() => open(allMovies[0])} onWheel={() => setWheelOpen(true)} />
            <SectionTitle right={`${movies.length} filme`}>Program filme</SectionTitle>
            <Card style={{ padding: 18, marginBottom: 20 }}>
              <FieldLabel>Data</FieldLabel>
              <DateChips value={showDate} today={now.today} onChange={setShowDate} />
              <View style={{ height: 14 }} />
              <FieldLabel>Format</FieldLabel>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {["all", ...FORMATS].map((f) => (
                  <Chip key={f} label={f === "all" ? "Toate" : f} selected={format === f} onPress={() => setFormat(f)} />
                ))}
              </ScrollView>
            </Card>
          </View>
        }
        ListEmptyComponent={<Text style={{ color: colors.muted, textAlign: "center", marginTop: 24 }}>Nu mai sunt proiecții pentru filtrul ales.</Text>}
        renderItem={({ item }) => <MovieCard movie={item} shows={item.dayShows} onPress={(s) => open(item, s)} />}
      />
      <WheelModal visible={wheelOpen} onClose={() => setWheelOpen(false)} />
    </>
  );
}
