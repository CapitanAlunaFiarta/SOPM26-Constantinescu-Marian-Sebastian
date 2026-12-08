import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, Switch, TextInput, View } from "react-native";
import { Text } from "../components/T";
import { useApp } from "../context/AppContext";
import { fetchAdminData, saveMovie } from "../lib/backend";
import { GENRES } from "../lib/movies";
import { Button, Card, Chip, SectionTitle, StatusNote } from "../components/ui";
import { FONTS } from "../theme";

const FORMATS = ["IMAX", "4DX", "VIP"];
const EMPTY_MOVIE = { title: "", genre: "Sci-Fi", format: "IMAX", rating: "8.0", poster: "", desc: "", times: "18:00, 20:30" };
const ERRORS = {
  invalid_title: "Titlul lipsește.",
  invalid_times: "Orele trebuie scrise HH:MM, separate prin virgulă.",
  invalid_poster: "Afișul trebuie să fie un link https://.",
  invalid_rating: "Nota trebuie să fie între 0 și 10 (ex. 8.5).",
  not_admin: "Nu mai ai drept de administrator."
};

const parseTimes = (text) => text.split(",").map((t) => t.trim()).filter(Boolean);

export default function AdminScreen() {
  const { colors, getToken, reloadMovies } = useApp();
  const [data, setData] = useState(undefined);
  const [draft, setDraft] = useState(EMPTY_MOVIE);
  const [timesEdit, setTimesEdit] = useState({});
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const token = await getToken();
    setData(token ? await fetchAdminData(token) : null);
  }, [getToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function save(movie, id) {
    if (busy) return;
    setBusy(true);
    const res = await saveMovie(await getToken(), movie, id);
    setBusy(false);
    if (res.status !== "ok") {
      setNote({ ok: false, text: ERRORS[res.error] || "Nu s-a putut salva." });
      return false;
    }
    setNote({ ok: true, text: `„${res.movie.title}” a fost salvat.` });
    await Promise.all([load(), reloadMovies()]);
    return true;
  }

  async function addMovie() {
    const ok = await save({ ...draft, times: parseTimes(draft.times) });
    if (ok) setDraft(EMPTY_MOVIE);
  }

  const inputStyle = {
    borderWidth: 1, borderColor: colors.chipBorder, borderRadius: 8, padding: 11, marginTop: 8,
    color: colors.text, backgroundColor: colors.elevated, fontFamily: FONTS.body
  };
  const setDraftField = (key) => (value) => setDraft((prev) => ({ ...prev, [key]: value }));

  if (data === undefined) return <Text style={{ color: colors.muted, padding: 24 }}>Se încarcă...</Text>;
  if (data === null) {
    return <Text style={{ color: colors.bad, padding: 24 }}>Nu ai acces. Intră în cont ca administrator din tab-ul Cont.</Text>;
  }

  const { stats, movies } = data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
        <Stat label="BILETE" value={stats.count} />
        <Stat label="ÎNCASĂRI" value={`${Number(stats.revenue).toFixed(0)} RON`} accent />
        <Stat label="LA INTRARE" value={stats.used} />
      </View>

      <StatusNote note={note} />

      <Card>
        <SectionTitle>Vânzări pe filme</SectionTitle>
        {stats.byMovie.length === 0 ? <Text style={{ color: colors.muted }}>Nicio vânzare încă.</Text> : null}
        {stats.byMovie.map((m) => (
          <View key={m.title} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 }}>
            <Text style={{ color: colors.text, flex: 1 }}>{m.title}</Text>
            <Text style={{ color: colors.muted }}>{m.count} • </Text>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>{Number(m.revenue).toFixed(2)} RON</Text>
          </View>
        ))}
      </Card>

      <Card>
        <SectionTitle>Filme în program</SectionTitle>
        {movies.map((m) => {
          const edited = timesEdit[m.id] ?? m.times.join(", ");
          return (
            <View key={m.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text style={{ color: m.active ? colors.text : colors.muted, fontFamily: FONTS.heading, fontSize: 18, flex: 1 }}>
                  {m.title} <Text style={{ color: colors.accent, fontSize: 13 }}>{m.format}</Text>
                </Text>
                <Switch
                  accessibilityLabel={`${m.title} în program`}
                  value={m.active}
                  onValueChange={(active) => save({ active }, m.id)}
                  trackColor={{ true: colors.accent }}
                />
              </View>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                <TextInput
                  accessibilityLabel={`Ore pentru ${m.title}`}
                  value={edited}
                  onChangeText={(t) => setTimesEdit((prev) => ({ ...prev, [m.id]: t }))}
                  style={[inputStyle, { flex: 1 }]}
                />
                {edited !== m.times.join(", ") ? (
                  <View style={{ marginTop: 8 }}>
                    <Button title="Salvează" onPress={() => save({ times: parseTimes(edited) }, m.id)} disabled={busy} />
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </Card>

      <Card>
        <SectionTitle>Adaugă film</SectionTitle>
        <TextInput placeholder="Titlu" placeholderTextColor={colors.muted} value={draft.title} onChangeText={setDraftField("title")} style={inputStyle} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {GENRES.filter((g) => g.id !== "all").map((g) => (
            <Chip key={g.id} label={g.id} selected={draft.genre === g.id} onPress={() => setDraftField("genre")(g.id)} />
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row", marginTop: 6 }}>
          {FORMATS.map((f) => (
            <Chip key={f} label={f} selected={draft.format === f} onPress={() => setDraftField("format")(f)} />
          ))}
        </View>
        <TextInput placeholder="Notă (ex. 8.5)" placeholderTextColor={colors.muted} value={draft.rating} onChangeText={setDraftField("rating")}
          keyboardType="decimal-pad" style={inputStyle} />
        <TextInput placeholder="Link afiș (https://...)" placeholderTextColor={colors.muted} value={draft.poster} onChangeText={setDraftField("poster")}
          autoCapitalize="none" style={inputStyle} />
        <TextInput placeholder="Descriere" placeholderTextColor={colors.muted} value={draft.desc} onChangeText={setDraftField("desc")}
          multiline style={[inputStyle, { minHeight: 70 }]} />
        <TextInput placeholder="Ore: 18:00, 20:30" placeholderTextColor={colors.muted} value={draft.times} onChangeText={setDraftField("times")}
          style={inputStyle} />
        <View style={{ height: 12 }} />
        <Button testID="add-movie" title={busy ? "Se salvează..." : "Adaugă filmul"} onPress={addMovie} disabled={busy || !draft.title.trim()} />
      </Card>

      <Card>
        <SectionTitle>Ultimele comenzi</SectionTitle>
        {stats.recent.map((t) => (
          <View key={t.id} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ color: colors.text, fontWeight: "700" }}>{t.movieTitle} — {t.date}, {t.time}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {t.id} • {t.seats} • {t.email} • {t.price} RON{t.paidWithStripe ? " • Stripe" : ""}{t.usedAt ? " • folosit" : ""}
            </Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

function Stat({ label, value, accent }) {
  const { colors } = useApp();
  return (
    <View style={{ flex: 1, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12 }}>
      <Text style={{ color: colors.muted, fontSize: 11, letterSpacing: 1 }}>{label}</Text>
      <Text style={{ color: accent ? colors.accent : colors.text, fontFamily: FONTS.heading, fontSize: 22, marginTop: 4 }}>{value}</Text>
    </View>
  );
}
