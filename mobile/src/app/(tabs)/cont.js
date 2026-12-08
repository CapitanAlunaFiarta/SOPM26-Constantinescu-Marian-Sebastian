import React, { useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Text } from "../../components/T";
import { useApp } from "../../context/AppContext";
import { claimAdmin } from "../../lib/backend";
import { Button, Card, Chip, SectionTitle, StatusNote, Tag } from "../../components/ui";
import { FONTS } from "../../theme";

export default function AccountScreen() {
  const { colors, session, authenticate, logout, syncAccountTickets, getToken, updateSessionUser } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);

  const inputStyle = {
    borderWidth: 1, borderColor: colors.chipBorder, borderRadius: 8, padding: 13, marginTop: 10,
    color: colors.text, backgroundColor: colors.elevated, fontFamily: FONTS.body
  };

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const submit = () => run(async () => {
    const res = await authenticate(mode, email.trim(), password);
    if (res.error) setNote({ ok: false, text: res.error });
    else setPassword("");
  });

  const sync = () => run(async () => {
    const added = await syncAccountTickets();
    setNote(added === null
      ? { ok: false, text: "Nu am putut încărca biletele contului." }
      : { ok: true, text: added > 0 ? `Am adăugat ${added} bilete din cont.` : "Toate biletele contului sunt deja aici." });
  });

  const becomeAdmin = () => run(async () => {
    const token = await getToken();
    const res = await claimAdmin(token, pin.trim());
    if (res.status === "ok") {
      updateSessionUser(res.user);
      setPin("");
      setNote({ ok: true, text: "Acum ești administrator." });
    } else {
      setNote({ ok: false, text: res.status === "bad_pin" ? "PIN greșit." : res.status === "locked" ? "Prea multe încercări. Așteaptă 10 minute." : "Serverul nu a răspuns." });
    }
  });

  if (!session) {
    return (
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Card>
          <SectionTitle>{mode === "login" ? "Intră în cont" : "Cont nou"}</SectionTitle>
          <Text style={{ color: colors.muted, lineHeight: 20 }}>
            Cu un cont, biletele cumpărate apar pe orice telefon și pe site.
          </Text>
          <View style={{ flexDirection: "row", marginTop: 12 }}>
            <Chip label="Autentificare" selected={mode === "login"} onPress={() => setMode("login")} />
            <Chip label="Înregistrare" selected={mode === "register"} onPress={() => setMode("register")} />
          </View>
          <TextInput testID="auth-email" value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={colors.muted}
            autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={inputStyle} />
          <TextInput testID="auth-password" value={password} onChangeText={setPassword} placeholder="Parolă (minim 6 caractere)"
            placeholderTextColor={colors.muted} secureTextEntry autoComplete={mode === "login" ? "password" : "new-password"} style={inputStyle} />
          <View style={{ height: 14 }} />
          <Button testID="auth-submit" title={busy ? "Se trimite..." : mode === "login" ? "Intră" : "Creează contul"} onPress={submit} disabled={busy} />
          <StatusNote note={note} />
        </Card>
      </ScrollView>
    );
  }

  const { user } = session;
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Card>
        <SectionTitle>Contul tău</SectionTitle>
        <Text testID="account-email" style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>{user.email}</Text>
        {user.isAdmin ? <View style={{ marginTop: 8 }}><Tag label="ADMINISTRATOR" color={colors.gold} /></View> : null}
        <View style={{ height: 14 }} />
        <Button title={busy ? "Se încarcă..." : "Sincronizează biletele"} onPress={sync} disabled={busy} />
        <StatusNote note={note} />
      </Card>

      {user.isAdmin ? (
        <Card>
          <SectionTitle>Administrare</SectionTitle>
          <Text style={{ color: colors.muted, marginBottom: 12 }}>Vânzări, filme și ore de proiecție.</Text>
          <Button testID="open-admin" title="Panou administrator" onPress={() => router.push("/admin")} />
        </Card>
      ) : (
        <Card>
          <SectionTitle>Personal cinema</SectionTitle>
          <Text style={{ color: colors.muted }}>Introdu PIN-ul personalului ca să primești acces de administrator.</Text>
          <TextInput testID="admin-pin" value={pin} onChangeText={setPin} placeholder="PIN personal" placeholderTextColor={colors.muted}
            keyboardType="number-pad" secureTextEntry style={inputStyle} />
          <View style={{ height: 12 }} />
          <Button title="Devino administrator" kind="outline" onPress={becomeAdmin} disabled={busy || pin.trim().length === 0} />
        </Card>
      )}

      <Button title="Deconectare" kind="danger" onPress={logout} />
    </ScrollView>
  );
}
