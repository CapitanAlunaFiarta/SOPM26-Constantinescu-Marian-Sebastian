import React, { useState } from "react";
import { ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { Text } from "../../components/T";
import { useApp } from "../../context/AppContext";
import { claimAdmin } from "../../lib/backend";
import { LOYALTY_TIERS } from "../../lib/catalog";
import { LinearGradient } from "expo-linear-gradient";
import { Button, Card, Chip, SectionTitle, StatusNote, Tag } from "../../components/ui";
import { FONTS } from "../../theme";
import BrandLogo from "../../components/BrandLogo";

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
    borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 13, marginTop: 10,
    color: colors.text, backgroundColor: colors.inset, fontFamily: FONTS.body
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
        {user.isAdmin ? <View style={{ marginTop: 8 }}><Tag label="Administrator" kind="orange" /></View> : null}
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
  black: { metal: ["#17181a", "#26272b", "#101113"], ink: "#f1f0ee", bar: "#ff751f", empty: "rgba(241,240,238,0.16)", sheen: 0.2, rim: 0.3 },
  silver: { metal: ["#595d63", "#6d7178", "#4e5258"], ink: "#f1f0ee", bar: "#ff751f", empty: "rgba(241,240,238,0.2)", sheen: 0.2, rim: 0.6 },
  gold: { metal: ["#a67a3a", "#cda35f", "#966b2f"], ink: "#1c1408", bar: "#fffaf0", empty: "rgba(28,20,8,0.16)", sheen: 0.5, rim: 0.6 }
};

function MemberCard({ member }) {
  const { colors } = useApp();
  const { width } = useWindowDimensions();
  const { tier, points } = member;
  const look = TIER_LOOK[tier.id];
  const ink = look.ink;
  const progress = tier.nextAt ? Math.min(1, (points - tier.minPoints) / (tier.nextAt - tier.minPoints)) : 1;
  const cardW = Math.min(width, 520) - 64;
  const bars = LOYALTY_TIERS.map((t) => (t.level <= tier.level ? 100 : t.level === tier.level + 1 ? Math.round(progress * 100) : 0));
  return (
    <Card>
      <SectionTitle>Card de membru</SectionTitle>
      <View style={{ borderRadius: 18, backgroundColor: "#000000", shadowColor: "#000000", shadowOpacity: 0.7, shadowRadius: 22, shadowOffset: { width: 0, height: 18 }, elevation: 12 }}>
        <LinearGradient testID="member-card" colors={look.metal} locations={[0, 0.45, 1]} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }}
          style={{ borderRadius: 18, aspectRatio: 1.586, padding: cardW * 0.058, justifyContent: "space-between", overflow: "hidden", borderWidth: 1, borderColor: `rgba(255,255,255,${look.rim})` }}>
          <LinearGradient pointerEvents="none" colors={["transparent", `rgba(255,255,255,${look.sheen / 2})`, `rgba(255,255,255,${look.sheen})`, `rgba(255,255,255,${look.sheen / 2})`, "transparent"]}
            locations={[0.27, 0.41, 0.5, 0.59, 0.73]} start={{ x: 0, y: 0.35 }} end={{ x: 1, y: 0.65 }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: ink, fontWeight: "700", letterSpacing: 2.2, fontSize: 12 }}>CINEMA</Text>
            <Text testID="member-level" style={{ color: ink, fontWeight: "700", fontSize: 12 }}>Nivel {tier.level}</Text>
          </View>
          <BrandLogo size={cardW * 0.35} bars={bars} ink={ink} bar={look.bar} empty={look.empty} label={`NIII7, nivel ${tier.level} din ${LOYALTY_TIERS.length}`} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2} style={{ color: ink, fontFamily: FONTS.black, fontSize: Math.max(15, cardW * 0.044), lineHeight: Math.max(18, cardW * 0.053) }}>{member.name}</Text>
              <Text style={{ color: ink, fontWeight: "700", fontSize: 11.5 }}>
                −{tier.snackPercent}% snack bar{tier.ticketPercent ? `, −${tier.ticketPercent}% bilete` : tier.freeRefill ? ", refill gratuit" : ""}
              </Text>
            </View>
            <Text testID="member-points" style={{ color: ink, fontFamily: FONTS.black, fontSize: Math.max(22, cardW * 0.064) }}>{points} <Text style={{ color: ink, fontWeight: "700", fontSize: 12 }}>puncte</Text></Text>
          </View>
        </LinearGradient>
      </View>
      <View style={{ height: 10, backgroundColor: colors.elevated, borderWidth: 1, borderColor: colors.border, borderRadius: 5, marginTop: 22, overflow: "hidden" }}>
        <View style={{ width: `${progress * 100}%`, height: 10, backgroundColor: colors.accent }} />
      </View>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
        {tier.nextAt ? `Încă ${tier.nextAt - points} puncte până la nivelul ${tier.level + 1}.` : "Ai atins cel mai înalt nivel."} Primești un punct la fiecare leu plătit.
      </Text>
      <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
        {LOYALTY_TIERS.map((t) => (
          <View key={t.id} style={{ flexDirection: "row", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.border, opacity: t.level === tier.level ? 1 : 0.6 }}>
            <Text style={{ color: t.level === tier.level ? colors.accentText : colors.text, fontWeight: "800", width: 70 }}>Nivel {t.level}</Text>
            <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }}>
              de la {t.minPoints} p · −{t.snackPercent}% snack bar{t.freeRefill ? " · refill" : ""}{t.ticketPercent ? ` · −${t.ticketPercent}% bilete` : ""}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
