import React, { useRef, useState } from "react";
import { Animated, Easing, Modal, View } from "react-native";
import Svg, { Circle, G, Path, Text as SvgText } from "react-native-svg";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { Button } from "./ui";
import { FONTS } from "../theme";

const SEGMENTS = [15, 5, 10, 15, 5, 10, 15, 5, 10, 15, 5, 10];
const STEP = 360 / SEGMENTS.length;
const SIZE = 260;
const C = SIZE / 2;
const R = 118;

const point = (deg, radius) => {
  const rad = (deg * Math.PI) / 180;
  return [C + radius * Math.sin(rad), C - radius * Math.cos(rad)];
};

function wedge(i) {
  const [x0, y0] = point(i * STEP - STEP / 2, R);
  const [x1, y1] = point(i * STEP + STEP / 2, R);
  return `M${C},${C} L${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} Z`;
}

export default function WheelModal({ visible, onClose }) {
  const { colors, wheelToday, spinWheel } = useApp();
  const spin = useRef(new Animated.Value(0)).current;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function start() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const res = await spinWheel();
    if (res.status !== "ok" && res.status !== "already") {
      setBusy(false);
      setMessage(res.status === "offline" ? "Roata are nevoie de internet." : "Serverul nu a răspuns. Încearcă din nou.");
      return;
    }
    const matches = SEGMENTS.map((p, i) => (p === res.percent ? i : -1)).filter((i) => i >= 0);
    const target = matches[Math.floor(Math.random() * matches.length)];
    spin.setValue(0);
    Animated.timing(spin, {
      toValue: 5 * 360 + (360 - target * STEP),
      duration: res.status === "already" ? 600 : 4200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true
    }).start(() => setBusy(false));
  }

  const rotate = spin.interpolate({ inputRange: [0, 360], outputRange: ["0deg", "360deg"] });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#000000cc", justifyContent: "center", padding: 20 }}>
        <View style={{ backgroundColor: colors.card, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: colors.border, alignItems: "center" }}>
          <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 24 }}>🎡 Roata Norocului</Text>
          <Text style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>Câștigi 5%, 10% sau 15% reducere la comandă.</Text>

          <View style={{ marginTop: 16, width: SIZE, height: SIZE + 14, alignItems: "center" }}>
            <View style={{ position: "absolute", top: 0, zIndex: 2, width: 0, height: 0, borderLeftWidth: 11, borderRightWidth: 11, borderTopWidth: 22,
              borderLeftColor: "transparent", borderRightColor: "transparent", borderTopColor: colors.accent }} />
            <Animated.View testID="wheel" style={{ marginTop: 10, transform: [{ rotate }] }}>
              <Svg width={SIZE} height={SIZE}>
                <Circle cx={C} cy={C} r={R + 8} fill="#2a2b30" />
                {SEGMENTS.map((p, i) => {
                  const [tx, ty] = point(i * STEP, R * 0.68);
                  return (
                    <G key={i}>
                      <Path d={wedge(i)} fill={p === 15 ? "#ff6600" : i % 2 ? "#1b1c22" : "#3a3c44"} stroke="#0c0c0f" strokeWidth={1} />
                      <SvgText x={tx} y={ty + 5} fill="#ffffff" fontSize={15} fontWeight="bold" textAnchor="middle" transform={`rotate(${i * STEP} ${tx} ${ty})`}>
                        {`${p}%`}
                      </SvgText>
                    </G>
                  );
                })}
                <Circle cx={C} cy={C} r={26} fill="#0c0c0f" stroke="#ff6600" strokeWidth={2} />
              </Svg>
            </Animated.View>
          </View>

          <Text accessibilityLiveRegion="polite" testID="wheel-result" style={{ color: wheelToday && !busy ? colors.text : colors.muted, fontWeight: "800", fontSize: 17, marginTop: 12, textAlign: "center" }}>
            {busy ? "Se învârte..." : wheelToday ? `Ai câștigat ${wheelToday.percent}% reducere` : "Ai o învârtire gratuită azi."}
          </Text>
          {wheelToday && !busy ? (
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4, textAlign: "center" }}>
              {wheelToday.used ? "Ai folosit-o deja azi. Mâine poți învârti din nou." : "Se aplică automat la următoarea ta comandă de azi."}
            </Text>
          ) : null}
          {message ? <Text style={{ color: colors.bad, marginTop: 6 }}>{message}</Text> : null}

          <View style={{ flexDirection: "row", gap: 10, marginTop: 16, alignSelf: "stretch" }}>
            <View style={{ flex: 1 }}><Button title="Închide" kind="outline" onPress={onClose} disabled={busy} /></View>
            {!wheelToday ? (
              <View style={{ flex: 1 }}><Button testID="spin" title="Învârte roata" onPress={start} disabled={busy} /></View>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
