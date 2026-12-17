import React, { useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Text } from "../../components/T";
import { useApp } from "../../context/AppContext";
import { FORMATS, isShowOpen } from "../../lib/catalog";
import { FONTS } from "../../theme";
import { Chip } from "../../components/ui";
import MovieCard from "../../components/MovieCard";
import DateChips from "../../components/DateChips";
import WheelModal from "../../components/WheelModal";

export default function ProgramScreen() {
  const { colors, movies: allMovies, now, showDate, setShowDate, wheelToday } = useApp();
  const router = useRouter();
  const [format, setFormat] = useState("all");
  const [wheelOpen, setWheelOpen] = useState(false);
  const movies = allMovies
    .map((m) => ({ ...m, dayShows: m.showtimes.filter((s) => isShowOpen(showDate, s.time, now) && (format === "all" || s.format === format)) }))
    .filter((m) => m.dayShows.length > 0);

  return (
    <>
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
              style={{ borderRadius: 16, padding: 20, borderWidth: 1, borderColor: colors.border, marginBottom: 12 }}
            >
              <Text style={{ color: colors.blue, fontFamily: FONTS.black, fontSize: 11, letterSpacing: 2 }}>
                CORPUL N · UNIVERSITATEA TRANSILVANIA
              </Text>
              <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 40, lineHeight: 44, letterSpacing: 2, marginTop: 6 }}>
                FILMELE <Text style={{ color: colors.accent, fontFamily: FONTS.heading, fontSize: 40 }}>ZILEI</Text>
              </Text>
              <Text style={{ color: colors.muted, marginTop: 6, fontSize: 13 }}>
                11 săli: IMAX, 4DX, VIP și săli 2D / 3D. Alege ora, locurile și intră cu codul QR.
              </Text>
              <Pressable
                testID="open-wheel"
                accessibilityRole="button"
                onPress={() => setWheelOpen(true)}
                style={{ alignSelf: "flex-start", marginTop: 12, borderWidth: 1, borderColor: colors.accent, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.card }}
              >
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13 }}>
                  🎡 Roata Norocului{wheelToday ? ` · −${wheelToday.percent}%${wheelToday.used ? " (folosită)" : ""}` : ""}
                </Text>
              </Pressable>
            </LinearGradient>
            <DateChips value={showDate} today={now.today} onChange={setShowDate} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
              {["all", ...FORMATS].map((f) => (
                <Chip key={f} label={f === "all" ? "Toate" : f} selected={format === f} onPress={() => setFormat(f)} />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={<Text style={{ color: colors.muted, textAlign: "center", marginTop: 24 }}>Nu mai sunt proiecții pentru filtrul ales.</Text>}
        renderItem={({ item }) => (
          <MovieCard movie={item} shows={item.dayShows} onPress={(s) => router.push(s ? `/film/${item.id}?ora=${s.time}&sala=${s.hall}` : `/film/${item.id}`)} />
        )}
      />
      <WheelModal visible={wheelOpen} onClose={() => setWheelOpen(false)} />
    </>
  );
}
