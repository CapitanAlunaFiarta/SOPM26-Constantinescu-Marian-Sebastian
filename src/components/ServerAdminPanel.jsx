import React, { useCallback, useEffect, useState } from "react";
import { useCinema } from "../context/CinemaContext";
import { fetchAdminData, saveMovie } from "../services/backend";

const FORMATS = ["IMAX", "4DX", "VIP"];
const GENRES = ["Sci-Fi", "Acțiune", "Thriller", "Biografic", "Animație"];
const EMPTY_MOVIE = { title: "", genre: "Sci-Fi", format: "IMAX", rating: "8.0", poster: "", desc: "", times: "18:00, 20:30" };
const ERRORS = {
  invalid_title: "Titlul lipsește.",
  invalid_times: "Orele trebuie scrise HH:MM, separate prin virgulă.",
  invalid_poster: "Afișul trebuie să fie un link https://.",
  invalid_rating: "Nota trebuie să fie între 0 și 10 (ex. 8.5).",
  not_admin: "Nu mai ai drept de administrator."
};
const parseTimes = (text) => text.split(",").map((t) => t.trim()).filter(Boolean);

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
      setNote({ ok: false, text: ERRORS[res.error] || "Nu s-a putut salva." });
      return false;
    }
    setNote({ ok: true, text: `„${res.movie.title}” a fost salvat.` });
    setTimesEdit((prev) => ({ ...prev, [res.movie.id]: undefined }));
    await Promise.all([load(), reloadMovies()]);
    return true;
  }

  async function addMovie(e) {
    e.preventDefault();
    if (await save({ ...draft, times: parseTimes(draft.times) })) setDraft(EMPTY_MOVIE);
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
      <div className="admin-list">
        {movies.map((m) => {
          const edited = timesEdit[m.id] ?? m.times.join(", ");
          return (
            <div key={m.id} className="admin-row" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input type="checkbox" checked={m.active} onChange={(e) => save({ active: e.target.checked }, m.id)} />
                <strong className="admin-movie">{m.title}</strong> [{m.format}]
              </label>
              <input
                aria-label={`Ore pentru ${m.title}`}
                value={edited}
                onChange={(e) => setTimesEdit((prev) => ({ ...prev, [m.id]: e.target.value }))}
                style={{ flex: 1, minWidth: 180 }}
              />
              {edited !== m.times.join(", ") && (
                <button type="button" className="btn-promo" disabled={busy} onClick={() => save({ times: parseTimes(edited) }, m.id)}>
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
        <div style={{ display: "flex", gap: 10 }}>
          <div className="input-group" style={{ flex: 1 }}>
            <label htmlFor="mv-genre">Gen</label>
            <select id="mv-genre" value={draft.genre} onChange={setField("genre")}>
              {GENRES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div className="input-group" style={{ flex: 1 }}>
            <label htmlFor="mv-format">Format</label>
            <select id="mv-format" value={draft.format} onChange={setField("format")}>
              {FORMATS.map((f) => <option key={f}>{f}</option>)}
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
          <label htmlFor="mv-times">Ore (ex. 18:00, 20:30)</label>
          <input id="mv-times" value={draft.times} onChange={setField("times")} />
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
              Bilet: {t.id} | Locuri: {t.seats} | Email: {t.email} | <b>{t.price} RON</b>
              {t.paidWithStripe ? " | Stripe" : ""}{t.usedAt ? " | folosit" : ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
