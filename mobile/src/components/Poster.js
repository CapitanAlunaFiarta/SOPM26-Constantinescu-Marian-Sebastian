import React, { useState } from "react";
import { Image, View } from "react-native";
import { Text } from "./T";
import { useApp } from "../context/AppContext";

export default function Poster({ movie, style }) {
  const { colors } = useApp();
  const [failed, setFailed] = useState(false);
  if (failed || !movie.poster) {
    return (
      <View style={[{ backgroundColor: colors.border, alignItems: "center", justifyContent: "center" }, style]}>
        <Text style={{ fontSize: 28 }}>🎬</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: movie.poster }}
      style={style}
      onError={() => setFailed(true)}
      accessibilityLabel={`Afiș ${movie.title}`}
    />
  );
}
