import React, { useCallback, useEffect, useState } from "react";
import { useCinema } from "../context/CinemaContext";
import { fetchAdminData, saveMovie } from "../services/backend";
import { AGE_RATINGS, HALLS, showFormat } from "../data/catalog";
import { ron } from "../utils/money";

const EMPTY_MOVIE = { title: "", genres: "", duration: "120", age: "PG-13", rating: "", poster: "", desc: "", shows: "" };
const ERRORS = {
  invalid_title: "Titlul lipsește.",
  invalid_times: "Proiecțiile trebuie scrise ora/sala/format, separate prin virgulă (ex. 18:00/10, 20:30/7/3D).",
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
/** Formatul se scrie doar la sălile care pot rula și 2D, și 3D. */
const showsText = (movie) =>
  (movie.showtimes || [])
    .map((s) => {
      const hall = HALLS[s.hall];
      return `${s.time}/${s.hall}${hall?.formats.length > 1 ? `/${showFormat(hall, s.format)}` : ""}`;
    })
    .join(", ");

function errorText(res) {
  if (res.error === "hall_conflict") {
    return `Sala ${res.details.hall} este ocupată: ${res.details.shows.join(" se suprapune cu ")}.`;
  }
  return ERRORS[res.error] || "Nu s-a putut salva.";
}

export default function ServerAdminPanel() {
  const { getToken, reloadMovies } = useCinema();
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
    if (busy) return false;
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

  async function addMovie(e) {
    e.preventDefault();
    const { title, age, poster, desc, rating } = draft;
    const movie = {
      title, age, poster, desc,
      genres: splitList(draft.genres),
      duration: Number(draft.duration),
      showtimes: parseShows(draft.shows),
      ...(rating.trim() ? { rating: rating.trim() } : {})
    };
    if (await save(movie)) setDraft(EMPTY_MOVIE);
  }

  const setField = (key) => (e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }));

  if (data === undefined) return <p className="empty-note">Se încarcă datele de pe server...</p>;
  if (data === null) return <p className="empty-note">Nu am putut încărca panoul de pe server.</p>;
  const { stats, movies } = data;

  return (
    <div className="server-admin">
      <div className="admin-stats">
        <span>VÂNZĂRI ONLINE ({stats.count} bilete, {stats.used} folosite la intrare):</span>
        <strong>{Number(stats.revenue).toFixed(2)} RON</strong>
      </div>
      {note && <p role="status" className={`promo-feedback ${note.ok ? "ok" : "err"}`}>{note.text}</p>}

      <h3>Vânzări pe filme</h3>
      <div className="admin-list">
        {stats.byMovie.length === 0 && <p className="empty-note">Nicio vânzare încă.</p>}
        {stats.byMovie.map((m) => (
          <div key={m.title} className="admin-row">
            <strong className="admin-movie">{m.title}</strong> — {m.count} comenzi — <b>{Number(m.revenue).toFixed(2)} RON</b>
          </div>
        ))}
      </div>

      <h3>Filme în program</h3>
      <p className="empty-note">
        Proiecțiile se scriu ora/sala, iar la sălile 1-7 și formatul: 20:30/7/3D. Săli:{" "}
        {Object.values(HALLS).map((h) => `${h.id} (${h.formats.join(" sau ")})`).join(", ")}.
      </p>
      <div className="admin-list">
        {movies.map((m) => {
          const edited = timesEdit[m.id] ?? showsText(m);
          return (
            <div key={m.id} className="admin-row" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input type="checkbox" checked={m.active} onChange={(e) => save({ active: e.target.checked }, m.id)} />
                <strong className="admin-movie">{m.title}</strong>
              </label>
              <input
                aria-label={`Proiecții pentru ${m.title}`}
                placeholder="ora/sala/format"
                value={edited}
                onChange={(e) => setTimesEdit((prev) => ({ ...prev, [m.id]: e.target.value }))}
                style={{ flex: 1, minWidth: 180 }}
              />
              {edited !== showsText(m) && (
                <button type="button" className="btn-promo" disabled={busy} onClick={() => save({ showtimes: parseShows(edited) }, m.id)}>
                  Salvează
                </button>
              )}
            </div>
          );
        })}
      </div>

      <h3>Adaugă film</h3>
      <form onSubmit={addMovie} className="admin-movie-form">
        <div className="input-group">
          <label htmlFor="mv-title">Titlu</label>
          <input id="mv-title" value={draft.title} onChange={setField("title")} />
        </div>
        <div className="admin-movie-fields">
          <div className="input-group" style={{ flex: 1 }}>
            <label htmlFor="mv-genre">Genuri</label>
            <input id="mv-genre" placeholder="Dramă, Comedie" value={draft.genres} onChange={setField("genres")} />
          </div>
          <div className="input-group" style={{ flex: 1 }}>
            <label htmlFor="mv-duration">Durată (min)</label>
            <input id="mv-duration" inputMode="numeric" value={draft.duration} onChange={setField("duration")} />
          </div>
          <div className="input-group" style={{ flex: 1 }}>
            <label htmlFor="mv-age">Vârstă</label>
            <select id="mv-age" value={draft.age} onChange={setField("age")}>
              {AGE_RATINGS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div className="input-group" style={{ flex: 1 }}>
            <label htmlFor="mv-rating">Notă</label>
            <input id="mv-rating" value={draft.rating} onChange={setField("rating")} />
          </div>
        </div>
        <div className="input-group">
          <label htmlFor="mv-poster">Link afiș (https://...)</label>
          <input id="mv-poster" value={draft.poster} onChange={setField("poster")} />
        </div>
        <div className="input-group">
          <label htmlFor="mv-desc">Descriere</label>
          <input id="mv-desc" value={draft.desc} onChange={setField("desc")} />
        </div>
        <div className="input-group">
          <label htmlFor="mv-times">Proiecții (ora/sala/format, ex. 18:00/10, 20:30/7/3D)</label>
          <input id="mv-times" value={draft.shows} onChange={setField("shows")} />
        </div>
        <button type="submit" className="btn-cinema" disabled={busy || !draft.title.trim()}>
          ADAUGĂ FILMUL
        </button>
      </form>

      <h3>Ultimele comenzi online</h3>
      <div className="admin-list">
        {stats.recent.map((t) => (
          <div key={t.id} className="admin-row">
            <strong className="admin-movie">{t.movieTitle}</strong> — {t.date} ({t.time})
            <br />
            <span className="admin-meta">
              Bilet: {t.id} | Locuri: {t.seats} | Email: {t.email} | <b>{ron(t.price)}</b>
              {t.paidWithStripe ? " | Stripe" : ""}{t.usedAt ? " | folosit" : ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
