import React, { useRef } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { FORMAT_PRICES, hallCapacity } from "../lib/catalog";
import { FONTS } from "../theme";

const SEAT_FREE = "#6a6e75";
const SEAT_EDGE = "#8a8e95";
const SEAT_TAKEN = "#1f2022";
const LABEL_W = 22;

export default function SeatMap({ hall, format, occupiedSeats, selectedIds, onToggleSeat }) {
  const { colors } = useApp();
  const { width } = useWindowDimensions();
  const scrollRef = useRef(null);
  const occupied = new Set(occupiedSeats);
  const selected = new Set(selectedIds);
  const price = FORMAT_PRICES[format];
  const cell = Math.max(26, Math.floor((width - 64 - LABEL_W * 2) / hall.cols));
  const gridW = hall.cols * cell;
  const free = hallCapacity(hall) - hall.layout.reduce(
    (sum, r) => sum + r.blocks.reduce((s, b) => s + b.seats.filter((x) => occupied.has(`R${r.row}L${x.number}`)).length, 0), 0
  );

  function seat(row, number, col, wheelchair) {
    const id = `R${row}L${number}`;
    const busy = occupied.has(id);
    const mine = selected.has(id);
    const state = busy ? "ocupat" : mine ? "selectat" : "disponibil";
    return (
      <Pressable
        key={id}
        testID={`seat-${id}`}
        accessibilityRole="button"
        accessibilityLabel={`Loc ${id} ${wheelchair ? "pentru fotoliu rulant " : ""}${price} RON ${state}`}
        accessibilityState={{ disabled: busy, selected: mine }}
        disabled={busy}
        onPress={() => onToggleSeat({ id, row, col: number, price })}
        hitSlop={2}
        style={{
          position: "absolute",
          left: col * cell + 2,
          width: (wheelchair ? 2 : 1) * cell - 4,
          height: cell - 4,
          borderTopLeftRadius: 7,
          borderTopRightRadius: 7,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
          borderTopWidth: 2,
          backgroundColor: busy ? SEAT_TAKEN : mine ? colors.accent : SEAT_FREE,
          borderTopColor: busy ? "#3a3c40" : mine ? "#ffffff" : SEAT_EDGE,
          alignItems: "center",
          justifyContent: "center"
        }}
      >
        <Text style={{ color: busy ? "#55585d" : mine ? "#000000" : "#e4e2e2", fontSize: 9, fontWeight: "700" }}>
          {busy ? "×" : wheelchair ? "♿" : number}
        </Text>
      </Pressable>
    );
  }

  return (
    <View accessibilityLabel="Harta locurilor din sală">
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 20 }}>Sala {hall.id} · {format}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{hall.description}</Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          <Text style={{ color: colors.text, fontWeight: "800" }}>{free}</Text> libere din {hallCapacity(hall)}
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onContentSizeChange={(w) => scrollRef.current?.scrollTo({ x: Math.max(0, (w - (width - 64)) / 2), animated: false })}
      >
        <View style={{ width: gridW + LABEL_W * 2, paddingBottom: 6 }}>
          <View style={{ alignItems: "center", marginBottom: 18 }}>
            <View style={{ width: gridW * 0.78, height: 18, borderTopWidth: 4, borderColor: "#f4f2ef", borderTopLeftRadius: gridW, borderTopRightRadius: gridW }} />
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: -6 }}>Ecran</Text>
          </View>
          {hall.layout.map(({ row, walkway, blocks }) => (
            <View key={row} style={{ flexDirection: "row", height: cell, marginTop: walkway ? walkway * cell * 0.7 : 0 }}>
              <Text style={{ width: LABEL_W, color: colors.muted, fontSize: 10, textAlign: "center", lineHeight: cell }}>{row}</Text>
              <View style={{ width: gridW, height: cell }}>
                {blocks.flatMap((b) => b.seats.map((s) => seat(row, s.number, s.col, b.wheelchair)))}
              </View>
              <Text style={{ width: LABEL_W, color: colors.muted, fontSize: 10, textAlign: "center", lineHeight: cell }}>{row}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 12 }}>
        {[["Liber", SEAT_FREE], ["Locul tău", colors.accent], ["Ocupat", SEAT_TAKEN]].map(([label, color]) => (
          <View key={label} style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: 14, height: 13, borderRadius: 4, backgroundColor: color, marginRight: 6, borderWidth: 1, borderColor: "#3a3c40" }} />
            <Text style={{ color: colors.muted, fontSize: 11 }}>{label}</Text>
          </View>
        ))}
        <Text style={{ color: colors.muted, fontSize: 11 }}>{price} RON / loc</Text>
      </View>
    </View>
  );
}
