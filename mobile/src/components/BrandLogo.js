import React from "react";
import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { Text } from "./T";

// Contururile lui N și 7 sunt luate din Montserrat Black, fontul logo-ului de pe site.
const N = "M57 700V0H251L607 426H517V0H747V700H553L197 274H287V700Z";
const SEVEN = "M2111 700 2375 84 2438 183H2106L2198 76V285H2003V0H2602V145L2369 700Z";
const WIDTH = 2627;
const BAR_X = [971, 1308, 1645];
const BAR_W = 170;
const FULL = [100, 100, 100];

export default function BrandLogo({ size = 31, bars = FULL, ink = "#fffdfd", bar = "#ff751f", empty = "transparent", label }) {
  return (
    <View accessible={!!label} accessibilityRole={label ? "image" : undefined} accessibilityLabel={label} importantForAccessibility={label ? "yes" : "no-hide-descendants"}>
      <Svg width={(size * WIDTH) / 1000} height={size * 0.7} viewBox={`0 0 ${WIDTH} 700`}>
        <Path d={N} fill={ink} />
        {BAR_X.map((x, i) => (
          <React.Fragment key={x}>
            <Rect x={x} y={0} width={BAR_W} height={700} fill={empty} />
            <Rect x={x} y={700 - bars[i] * 7} width={BAR_W} height={bars[i] * 7} fill={bar} />
          </React.Fragment>
        ))}
        <Path d={SEVEN} fill={ink} />
      </Svg>
    </View>
  );
}

export function HeaderLogo({ color }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Cinema NIII7">
      <Text style={{ color, fontSize: 9.6, fontWeight: "700", letterSpacing: 4.4 }}>CINEMA</Text>
      <View style={{ marginTop: 6 }}>
        <BrandLogo size={31} ink={color} />
      </View>
    </View>
  );
}
