import React, { useState } from "react";
import { Image, View } from "react-native";
import BrandLogo from "./BrandLogo";
import { useApp } from "../context/AppContext";

export default function Poster({ movie, style }) {
  const { colors } = useApp();
  const [failed, setFailed] = useState(false);
  if (failed || !movie.poster) {
    return (
      <View style={[{ backgroundColor: colors.elevated, alignItems: "center", justifyContent: "center" }, style]}>
        <BrandLogo size={22} ink={colors.muted} bar={colors.muted} />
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
