import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, Switch, TextInput, View } from "react-native";
import { Text } from "../components/T";
import { useApp } from "../context/AppContext";
import { fetchAdminData, saveMovie } from "../lib/backend";
import { AGE_RATINGS, HALLS, showFormat } from "../lib/catalog";
import { Button, Card, Chip, SectionTitle, StatusNote } from "../components/ui";
import { FONTS } from "../theme";

const EMPTY_MOVIE = { title: "", genres: "", duration: "120", age: "PG-13", rating: "", poster: "", desc: "", shows: "" };
const ERRORS = {
  invalid_title: "Titlul lipsește.",
  invalid_times: "Proiecțiile se scriu ora/sala/format, separate prin virgulă (ex. 18:00/10, 20:30/7/3D).",
  invalid_genre: "Scrie între 1 și 5 genuri, separate prin virgulă.",
  invalid_duration: "Durata trebuie să fie în minute (ex. 120).",
  invalid_poster: "Afișul trebuie să fie un link https://.",
  invalid_rating: "Nota trebuie să fie între 0 și 10 (ex. 8.5).",
  not_admin: "Nu mai ai drept de administrator."
};

const splitList = (text) => text.split(",").map((t) => t.trim()).filter(Boolean);
const parseShows = (text) =>
  splitList(text).map((item) => {
    const [time, hall, format] = item.split("/").map((p) => p.trim());
    return { time, hall: Number(hall), ...(format ? { format: format.toUpperCase() } : {}) };
  });
const showsText = (movie) =>
  (movie.showtimes || [])
    .map((s) => {
      const hall = HALLS[s.hall];
      return `${s.time}/${s.hall}${hall?.formats.length > 1 ? `/${showFormat(hall, s.format)}` : ""}`;
    })
    .join(", ");

function errorText(res) {
  if (res.error === "hall_conflict") return `Sala ${res.details.hall} este ocupată: ${res.details.shows.join(" se suprapune cu ")}.`;
  return ERRORS[res.error] || "Nu s-a putut salva.";
}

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
      setNote({ ok: false, text: errorText(res) });
      return false;
    }
    setNote({ ok: true, text: `„${res.movie.title}” a fost salvat.` });
    setTimesEdit((prev) => ({ ...prev, [res.movie.id]: undefined }));
    await Promise.all([load(), reloadMovies()]);
    return true;
  }

  async function addMovie() {
    const { title, age, poster, desc, rating } = draft;
    const ok = await save({
      title, age, poster, desc,
      genres: splitList(draft.genres),
      duration: Number(draft.duration),
      showtimes: parseShows(draft.shows),
      ...(rating.trim() ? { rating: rating.trim() } : {})
    });
    if (ok) setDraft(EMPTY_MOVIE);
  }

  const inputStyle = {
    borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 11, marginTop: 8,
    color: colors.text, backgroundColor: colors.inset, fontFamily: FONTS.body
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
            <Text style={{ color: colors.accentText, fontWeight: "700" }}>{Number(m.revenue).toFixed(2)} RON</Text>
          </View>
        ))}
      </Card>

      <Card>
        <SectionTitle>Filme în program</SectionTitle>
        {movies.map((m) => {
          const current = showsText(m);
          const edited = timesEdit[m.id] ?? current;
          return (
            <View key={m.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text style={{ color: m.active ? colors.text : colors.muted, fontFamily: FONTS.heading, fontSize: 18, flex: 1 }}>
                  {m.title} <Text style={{ color: colors.accentText, fontSize: 13 }}>{m.duration ? `${m.duration} min` : ""}</Text>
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
                  accessibilityLabel={`Proiecții pentru ${m.title}`}
                  placeholder="18:00/10, 20:30/7/3D"
                  placeholderTextColor={colors.muted}
                  value={edited}
                  onChangeText={(t) => setTimesEdit((prev) => ({ ...prev, [m.id]: t }))}
                  style={[inputStyle, { flex: 1 }]}
                />
                {edited !== current ? (
                  <View style={{ marginTop: 8 }}>
                    <Button title="Salvează" onPress={() => save({ showtimes: parseShows(edited) }, m.id)} disabled={busy} />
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
        <TextInput placeholder="Genuri: Sci-Fi, Aventură" placeholderTextColor={colors.muted} value={draft.genres} onChangeText={setDraftField("genres")} style={inputStyle} />
        <TextInput placeholder="Durata în minute" placeholderTextColor={colors.muted} value={draft.duration} onChangeText={setDraftField("duration")}
          keyboardType="number-pad" style={inputStyle} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {AGE_RATINGS.map((a) => (
            <Chip key={a} label={a} selected={draft.age === a} onPress={() => setDraftField("age")(a)} />
          ))}
        </ScrollView>
        <TextInput placeholder="Notă (ex. 8.5)" placeholderTextColor={colors.muted} value={draft.rating} onChangeText={setDraftField("rating")}
          keyboardType="decimal-pad" style={inputStyle} />
        <TextInput placeholder="Link afiș (https://...)" placeholderTextColor={colors.muted} value={draft.poster} onChangeText={setDraftField("poster")}
          autoCapitalize="none" style={inputStyle} />
        <TextInput placeholder="Descriere" placeholderTextColor={colors.muted} value={draft.desc} onChangeText={setDraftField("desc")}
          multiline style={[inputStyle, { minHeight: 70 }]} />
        <TextInput placeholder="Proiecții: 18:00/10, 20:30/7/3D" placeholderTextColor={colors.muted} value={draft.shows} onChangeText={setDraftField("shows")}
          autoCapitalize="characters" style={inputStyle} />
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>ora/sala/format · sălile 1–4 mici, 5–7 mari (2D sau 3D), 8–9 4DX, 10 IMAX, 11 VIP</Text>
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
