import React from "react";
import { Image, Pressable, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { youtubeId } from "../lib/catalog";
import { FONTS } from "../theme";

export default function Trailer({ movie }) {
  const { colors } = useApp();
  const id = youtubeId(movie.trailer);
  if (!id) return null;
  return (
    <Pressable
      testID="trailer"
      accessibilityRole="button"
      accessibilityLabel={`Vezi trailerul ${movie.title} pe YouTube`}
      onPress={() => WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${id}`)}
      style={({ pressed }) => ({ alignSelf: "stretch", borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.85 : 1 })}
    >
      <Image source={{ uri: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` }} resizeMode="cover" style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000000" }} />
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.25)" }}>
        <View style={{ width: 64, height: 44, borderRadius: 12, backgroundColor: "#ff0000", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#ffffff", fontSize: 22, marginLeft: 3 }}>▶</Text>
        </View>
      </View>
      <View style={{ position: "absolute", left: 12, bottom: 10 }}>
        <Text style={{ color: "#ffffff", fontFamily: FONTS.heading, fontSize: 16, letterSpacing: 1, textShadowColor: "#000000", textShadowRadius: 6 }}>TRAILER</Text>
      </View>
    </Pressable>
  );
}
