import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useApp } from "../context/AppContext";
import { SEAT_COLS, SEAT_ROWS } from "../lib/tickets";
import { getSeatMeta } from "../lib/validation";

const GAP = 4;
const AISLE_AFTER_COL = 6;

export default function SeatMap({ format, occupiedSeats, selectedIds, onToggleSeat }) {
  const { colors } = useApp();
  const { width } = useWindowDimensions();
  const size = Math.max(18, Math.floor((width - 32 - 24 - GAP * (SEAT_COLS + 1)) / SEAT_COLS));
  const typeColor = { standard: colors.seatFree, premium: colors.seatPremium, vip: colors.seatVip };

  return (
    <View accessibilityLabel="Harta locurilor">
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.accent, marginBottom: 4 }} />
      <Text style={{ color: colors.muted, textAlign: "center", marginBottom: 10, fontSize: 12 }}>ECRAN</Text>
      {Array.from({ length: SEAT_ROWS }, (_, r) => {
        const meta = getSeatMeta(r, format);
        return (
          <View key={r} style={{ flexDirection: "row", justifyContent: "center", marginBottom: GAP }}>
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
                    height: size,
                    borderRadius: 5,
                    marginLeft: GAP,
                    marginRight: c + 1 === AISLE_AFTER_COL ? GAP * 3 : 0,
                    backgroundColor: busy ? colors.seatBusy : selected ? colors.seatSelected : typeColor[meta.type],
                    borderWidth: selected ? 2 : 0,
                    borderColor: colors.text
                  }}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
