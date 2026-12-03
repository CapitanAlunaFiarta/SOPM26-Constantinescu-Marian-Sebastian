import React, { useState } from "react";
import { Alert, FlatList, Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useApp } from "../../context/AppContext";
import { fetchRemoteTicket, serverTicketToLocal } from "../../lib/backend";
import { Button, Card, StatusNote } from "../../components/ui";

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
          <Text style={{ color: colors.text, fontWeight: "800", marginBottom: 8 }}>Adaugă un bilet cumpărat pe alt dispozitiv</Text>
          <TextInput
            testID="import-code"
            value={code}
            onChangeText={setCode}
            placeholder="Codul biletului (NIII7-...)"
            placeholderTextColor={colors.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, color: colors.text, backgroundColor: colors.bg }}
          />
          <View style={{ marginTop: 10 }}>
            <Button testID="import-submit" title={busy ? "Se caută..." : "Adaugă"} onPress={importByCode} disabled={busy} />
          </View>
          <StatusNote note={note} />
        </Card>
      }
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
