import React from "react";
import { ScrollView } from "react-native";
import { addDays } from "../lib/catalog";
import { dayLabel } from "../lib/dates";
import { Chip } from "./ui";

const DAYS = 7;

export default function DateChips({ value, today, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
      {Array.from({ length: DAYS }, (_, i) => addDays(today, i)).map((iso) => (
        <Chip key={iso} label={dayLabel(iso, today)} selected={iso === value} onPress={() => onChange(iso)} />
      ))}
    </ScrollView>
  );
}
