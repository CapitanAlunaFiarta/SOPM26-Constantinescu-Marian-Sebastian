import React from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { SEAT_COLS, SEAT_ROWS } from "../lib/tickets";
import { getSeatMeta } from "../lib/validation";
import { FONTS, SEAT_STYLES } from "../theme";

const GAP = 4;
const AISLE = 14;
const AISLE_AFTER = [3, 9];

export default function SeatMap({ format, occupiedSeats, selectedIds, onToggleSeat }) {
  const { colors } = useApp();
  const { width } = useWindowDimensions();
  const available = width - 32 - 32 - AISLE * AISLE_AFTER.length - GAP * SEAT_COLS;
  const size = Math.max(18, Math.floor(available / SEAT_COLS));

  return (
    <View accessibilityLabel="Harta locurilor">
      <LinearGradient
        colors={["rgba(255,183,0,0.9)", "rgba(255,102,0,0.15)"]}
        style={{ height: 10, borderTopLeftRadius: 40, borderTopRightRadius: 40, marginHorizontal: 18 }}
      />
      <Text style={{ color: colors.gold, textAlign: "center", fontFamily: FONTS.headingMd, letterSpacing: 4, fontSize: 12, marginTop: 8, marginBottom: 16 }}>
        ECRAN
      </Text>
      {Array.from({ length: SEAT_ROWS }, (_, r) => {
        const meta = getSeatMeta(r, format);
        const look = SEAT_STYLES[meta.type];
        return (
          <View key={r} style={{ flexDirection: "row", justifyContent: "center", marginBottom: GAP + 2 }}>
            {Array.from({ length: SEAT_COLS }, (_, c) => {
              const id = `R${r + 1}L${c + 1}`;
              const busy = occupiedSeats.includes(id);
              const selected = selectedIds.includes(id);
              return (
                <Pressable
                  key={id}
                  testID={`seat-${id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Rândul ${r + 1}, locul ${c + 1}, ${busy ? "ocupat" : meta.label}`}
                  accessibilityState={{ disabled: busy, selected }}
                  disabled={busy}
                  onPress={() => onToggleSeat({ id, price: meta.price, label: meta.label })}
                  style={{
                    width: size,
                    height: size - 1,
                    marginHorizontal: GAP / 2,
                    marginRight: AISLE_AFTER.includes(c + 1) ? GAP / 2 + AISLE : GAP / 2,
                    borderTopLeftRadius: 8,
                    borderTopRightRadius: 8,
                    borderBottomLeftRadius: 3,
                    borderBottomRightRadius: 3,
                    borderTopWidth: 2,
                    backgroundColor: busy ? "#25262b" : selected ? colors.accent : look.bg,
                    borderTopColor: busy ? "#373a40" : selected ? "#ffffff" : look.top,
                    opacity: busy ? 0.35 : 1,
                    transform: [{ scale: selected ? 1.12 : 1 }],
                    shadowColor: selected ? colors.accent : "#000000",
                    shadowOpacity: selected ? 0.9 : 0.5,
                    shadowRadius: selected ? 10 : 4,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: selected ? 8 : 2
                  }}
                />
              );
            })}
          </View>
        );
      })}
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 14 }}>
        {[
          ["Standard", SEAT_STYLES.standard.bg],
          ["Premium", SEAT_STYLES.premium.bg],
          ["VIP Ultra", SEAT_STYLES.vip.bg],
          ["Ocupat", "#25262b"],
          ["Locul tău", colors.accent]
        ].map(([label, color]) => (
          <View key={label} style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: 14, height: 13, borderRadius: 4, backgroundColor: color, marginRight: 6 }} />
            <Text style={{ color: colors.muted, fontSize: 11 }}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
