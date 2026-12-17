import React, { useRef, useState } from "react";
import { Animated, Easing, Modal, View } from "react-native";
import Svg, { Circle, G, Path, Text as SvgText } from "react-native-svg";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { Button } from "./ui";
import { FONTS } from "../theme";
import BrandLogo from "./BrandLogo";

const SEGMENTS = [15, 5, 10, 15, 5, 10, 15, 5, 10, 15, 5, 10];
const STEP = 360 / SEGMENTS.length;
const SIZE = 260;
const C = SIZE / 2;
const R = 112;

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
        <View style={{ backgroundColor: colors.card, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: colors.border, alignItems: "center" }}>
          <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 20 }}>Roata Norocului</Text>
          <Text style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>Câștigi 5%, 10% sau 15% reducere la comandă.</Text>

          <View style={{ marginTop: 16, width: SIZE, height: SIZE + 14, alignItems: "center" }}>
            <View style={{ position: "absolute", top: 0, zIndex: 2, width: 0, height: 0, borderLeftWidth: 11, borderRightWidth: 11, borderTopWidth: 22,
              borderLeftColor: "transparent", borderRightColor: "transparent", borderTopColor: "#ff751f" }} />
            <Animated.View testID="wheel" style={{ marginTop: 10, transform: [{ rotate }] }}>
              <Svg width={SIZE} height={SIZE}>
                <Circle cx={C} cy={C} r={R + 15} fill="#2c2d31" stroke="#5a5c61" strokeWidth={1.5} />
                <Circle cx={C} cy={C} r={R + 3} fill="#0c0c0d" />
                {SEGMENTS.map((_, i) => {
                  const [dx, dy] = point(i * STEP + STEP / 2, R + 9);
                  return <Circle key={`dot${i}`} cx={dx} cy={dy} r={2.6} fill="#e9e7e4" />;
                })}
                {SEGMENTS.map((p, i) => {
                  const [tx, ty] = point(i * STEP, R * 0.68);
                  return (
                    <G key={i}>
                      <Path d={wedge(i)} fill={p === 15 ? "#6e3514" : i % 2 ? "#1a1b1d" : "#232427"} stroke="#0c0c0d" strokeWidth={1} />
                      <SvgText x={tx} y={ty + 5} fill={p === 15 ? "#b8642f" : "#8d8f93"} fontSize={15} fontWeight="900" fontFamily={FONTS.black} textAnchor="middle" transform={`rotate(${i * STEP} ${tx} ${ty})`}>
                        {`${p}%`}
                      </SvgText>
                    </G>
                  );
                })}
                <Circle cx={C} cy={C} r={30} fill="#0c0c0d" />
                <Circle cx={C} cy={C} r={26} fill="#26272b" stroke="rgba(255,255,255,0.28)" strokeWidth={1} />
              </Svg>
            </Animated.View>
            <View pointerEvents="none" style={{ position: "absolute", top: 10, left: 0, width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" }}>
              <BrandLogo size={15} ink="#f1f0ee" />
            </View>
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
