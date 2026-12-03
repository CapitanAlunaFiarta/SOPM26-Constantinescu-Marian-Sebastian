import React from "react";
import { Alert, FlatList, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useApp } from "../../context/AppContext";
import { Button, Card } from "../../components/ui";

export default function MyTicketsScreen() {
  const { tickets, colors, removeTicket } = useApp();
  const router = useRouter();

  function confirmDelete(ticket) {
    Alert.alert("Ștergi biletul?", `${ticket.movieTitle} — ${ticket.date}, ${ticket.time}`, [
      { text: "Anulează", style: "cancel" },
      { text: "Șterge", style: "destructive", onPress: () => removeTicket(ticket.id) }
    ]);
  }

  return (
    <FlatList
      data={tickets}
      keyExtractor={(t) => t.id}
      contentContainerStyle={{ padding: 16, flexGrow: 1 }}
      ListEmptyComponent={
        <Text style={{ color: colors.muted, textAlign: "center", marginTop: 40 }}>
          Nu ai niciun bilet încă. Alege un film din Program.
        </Text>
      }
      renderItem={({ item }) => (
        <Card>
          <Pressable accessibilityRole="button" onPress={() => router.push(`/bilet/${item.id}`)}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>{item.movieTitle}</Text>
            <Text style={{ color: colors.accent, marginTop: 2 }}>{item.format} • {item.date} • {item.time}</Text>
            <Text style={{ color: colors.muted, marginTop: 4 }}>Locuri: {item.seats}</Text>
            <Text style={{ color: colors.muted, marginTop: 2 }}>{item.id}</Text>
          </Pressable>
          <View style={{ marginTop: 10, flexDirection: "row", gap: 10 }}>
            <Button title="Deschide" onPress={() => router.push(`/bilet/${item.id}`)} />
            <Button title="Șterge" kind="danger" onPress={() => confirmDelete(item)} />
          </View>
        </Card>
      )}
    />
  );
}
