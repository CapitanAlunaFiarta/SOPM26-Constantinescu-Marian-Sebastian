import React, { useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Text } from "../../components/T";
import { useApp } from "../../context/AppContext";
import { claimAdmin } from "../../lib/backend";
import { LOYALTY_TIERS } from "../../lib/catalog";
import { LinearGradient } from "expo-linear-gradient";
import { Button, Card, Chip, SectionTitle, StatusNote, Tag } from "../../components/ui";
import { FONTS } from "../../theme";

export default function AccountScreen() {
  const { colors, session, authenticate, logout, syncAccountTickets, getToken, updateSessionUser, member } = useApp();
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
            Cu un cont, biletele cumpărate apar pe orice telefon și pe site, iar cardul de membru îți dă −10% la snack bar de la prima comandă.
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
      {member ? <MemberCard member={member} /> : null}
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

const TIER_LOOK = {
  black: ["#2a2b30", "#0c0c0f"],
  silver: ["#c9ccd3", "#6e737c"],
  gold: ["#f3d58a", "#a8792a"]
};

function MemberCard({ member }) {
  const { colors } = useApp();
  const { tier, points } = member;
  const dark = tier.id === "black";
  const ink = dark ? "#ffffff" : "#111111";
  const progress = tier.nextAt ? Math.min(1, (points - tier.minPoints) / (tier.nextAt - tier.minPoints)) : 1;
  return (
    <Card>
      <SectionTitle>Card de membru</SectionTitle>
      <LinearGradient testID="member-card" colors={TIER_LOOK[tier.id]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ borderRadius: 16, padding: 18, aspectRatio: 1.6, justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: ink, fontFamily: FONTS.black, letterSpacing: 2, fontSize: 12 }}>CINEMA</Text>
          <Text testID="member-level" style={{ color: ink, fontFamily: FONTS.bodyBold, fontSize: 13 }}>Nivel {tier.level}</Text>
        </View>
        <Text style={{ color: ink, fontFamily: FONTS.heading, fontSize: 52, letterSpacing: 2 }}>
          N<Text style={{ color: colors.accent, fontFamily: FONTS.heading, fontSize: 52 }}>III</Text>7
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: ink, fontFamily: FONTS.bodyBold, fontSize: 15 }}>{member.name}</Text>
            <Text style={{ color: ink, fontSize: 11, opacity: 0.8 }}>
              −{tier.snackPercent}% snack bar{tier.freeRefill ? " · refill gratuit" : ""}{tier.ticketPercent ? ` · −${tier.ticketPercent}% bilete` : ""}
            </Text>
          </View>
          <Text testID="member-points" style={{ color: ink, fontFamily: FONTS.heading, fontSize: 22 }}>{points} <Text style={{ color: ink, fontSize: 12 }}>puncte</Text></Text>
        </View>
      </LinearGradient>
      <View style={{ height: 6, backgroundColor: colors.elevated, borderRadius: 3, marginTop: 14, overflow: "hidden" }}>
        <View style={{ width: `${progress * 100}%`, height: 6, backgroundColor: colors.accent }} />
      </View>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
        {tier.nextAt ? `Încă ${tier.nextAt - points} puncte până la nivelul ${tier.level + 1}.` : "Ai atins cel mai înalt nivel."} Primești un punct la fiecare leu plătit.
      </Text>
      <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
        {LOYALTY_TIERS.map((t) => (
          <View key={t.id} style={{ flexDirection: "row", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.border, opacity: t.level === tier.level ? 1 : 0.6 }}>
            <Text style={{ color: t.level === tier.level ? colors.accent : colors.text, fontWeight: "800", width: 70 }}>Nivel {t.level}</Text>
            <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }}>
              de la {t.minPoints} p · −{t.snackPercent}% snack bar{t.freeRefill ? " · refill" : ""}{t.ticketPercent ? ` · −${t.ticketPercent}% bilete` : ""}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
