import React, { useState } from "react";
import { Alert, FlatList, Pressable, TextInput, View } from "react-native";
import { Text } from "../../components/T";
import { useRouter } from "expo-router";
import { useApp } from "../../context/AppContext";
import { fetchRemoteTicket, serverTicketToLocal } from "../../lib/backend";
import { Button, Card, StatusNote } from "../../components/ui";
import { FONTS } from "../../theme";

export default function MyTicketsScreen() {
  const { tickets, colors, removeTicket, addTicketFromServer } = useApp();
  const [code, setCode] = useState("");
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  function confirmDelete(ticket) {
    Alert.alert("Ștergi biletul?", `${ticket.movieTitle} — ${ticket.date}, ${ticket.time}`, [
      { text: "Anulează", style: "cancel" },
      { text: "Șterge", style: "destructive", onPress: () => removeTicket(ticket.id) }
    ]);
  }

  async function importByCode() {
    const id = code.trim().toUpperCase();
    if (!id || busy) return;
    setBusy(true);
    const res = await fetchRemoteTicket(id);
    if (res.status === "ok") {
      const added = await addTicketFromServer(serverTicketToLocal(res.ticket, res.ticket.sig));
      setNote({ ok: added, text: added ? "Biletul a fost adăugat." : "Biletul e deja în lista ta." });
      if (added) setCode("");
    } else if (res.status === "unknown") {
      setNote({ ok: false, text: "Nu există niciun bilet cu acest cod." });
    } else if (res.status === "offline") {
      setNote({ ok: false, text: "Fără conexiune la internet." });
    } else {
      setNote({ ok: false, text: "Serverul nu a răspuns corect." });
    }
    setBusy(false);
  }

  return (
    <FlatList
      data={tickets}
      keyExtractor={(t) => t.id}
      contentContainerStyle={{ padding: 16, flexGrow: 1 }}
      ListHeaderComponent={
        <Card>
          <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 17, letterSpacing: 1, marginBottom: 8, textTransform: "uppercase" }}>Adaugă un bilet cumpărat pe alt dispozitiv</Text>
          <TextInput
            testID="import-code"
            value={code}
            onChangeText={setCode}
            placeholder="Codul biletului (NIII7-...)"
            placeholderTextColor={colors.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            style={{ borderWidth: 1, borderColor: colors.chipBorder, borderRadius: 8, padding: 13, color: colors.text, backgroundColor: colors.elevated, fontFamily: FONTS.body }}
          />
          <View style={{ marginTop: 10 }}>
            <Button testID="import-submit" title={busy ? "Se caută..." : "Adaugă"} onPress={importByCode} disabled={busy} />
          </View>
          <StatusNote note={note} />
        </Card>
      }
      ListEmptyComponent={
        <View style={{ alignItems: "center", marginTop: 40 }}>
          <Text style={{ fontSize: 48 }}>🎟️</Text>
          <Text style={{ color: colors.muted, textAlign: "center", marginTop: 8 }}>
            Nu ai niciun bilet încă. Alege un film din Program.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <Card style={{ borderLeftWidth: 4, borderLeftColor: colors.accent }}>
          <Pressable accessibilityRole="button" onPress={() => router.push(`/bilet/${item.id}`)}>
            <Text style={{ color: colors.text, fontSize: 22, fontFamily: FONTS.heading, textTransform: "uppercase" }}>{item.movieTitle}</Text>
            <Text style={{ color: colors.accent, marginTop: 2, fontWeight: "700" }}>{item.format}{item.hall ? ` · Sala ${item.hall}` : ""} • {item.date} • {item.time}</Text>
            <Text style={{ color: colors.muted, marginTop: 4 }}>Locuri: {item.seats}</Text>
            <Text style={{ color: colors.muted, marginTop: 2 }}>{item.id}</Text>
          </Pressable>
          <View style={{ marginTop: 12, flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Button title="Deschide" onPress={() => router.push(`/bilet/${item.id}`)} /></View>
            <View style={{ flex: 1 }}><Button title="Șterge" kind="danger" onPress={() => confirmDelete(item)} /></View>
          </View>
        </Card>
      )}
    />
  );
}
