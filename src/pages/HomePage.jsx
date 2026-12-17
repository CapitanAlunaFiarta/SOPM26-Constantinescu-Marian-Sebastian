import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FORMATS, HALLS, dateLabel, isShowOpen } from "../data/catalog";
import { useCinema } from "../context/CinemaContext";
import DatePicker from "../components/DatePicker";
import MovieCard from "../components/MovieCard";

const ZOOM_DURATION_MS = 420;

const FORMAT_TABS = [{ id: "all", label: "Toate" }, ...FORMATS.map((f) => ({ id: f, label: f }))];

/** Fără diacritice și majuscule, ca „avengers” să găsească „Avengers: Doomsday”. */
const plain = (text) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export default function HomePage() {
  const navigate = useNavigate();
  const { movies, setIsZooming, now, showDate, setShowDate } = useCinema();
  const [params, setParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState("");
  const zoomTimerRef = useRef(null);

  const selectedFormat = FORMATS.includes(params.get("format")) ? params.get("format") : "all";
  const setSelectedFormat = (id) =>
    setParams(id === "all" ? {} : { format: id }, { replace: true, preventScrollReset: true });

  const programRef = useRef(null);
  const openedWithFormat = useRef(selectedFormat !== "all");
  useEffect(() => {
    if (openedWithFormat.current) programRef.current?.scrollIntoView?.();
  }, []);

  useEffect(
    () => () => {
      clearTimeout(zoomTimerRef.current);
      setIsZooming(false);
    },
    [setIsZooming]
  );

  function handleOpenMovie(movie, show) {
    if (zoomTimerRef.current) return;
    setIsZooming(true);
    zoomTimerRef.current = setTimeout(() => {
      zoomTimerRef.current = null;
      setIsZooming(false);
      const query = show ? `?${new URLSearchParams({ ora: show.time, sala: show.hall })}` : "";
      navigate(`/film/${movie.id}${query}`);
    }, ZOOM_DURATION_MS);
  }

  const query = plain(searchQuery);

  const results = movies
    .filter((m) => plain(m.title).includes(query))
    .map((movie) => ({
      movie,
      shows: movie.showtimes.filter(
        (s) => isShowOpen(showDate, s.time, now) && (selectedFormat === "all" || s.format === selectedFormat)
      )
    }))
    .filter(({ shows }) => shows.length > 0 || selectedFormat === "all")
    .sort((a, b) => (b.shows.length > 0) - (a.shows.length > 0));

  return (
    <main className="view-page">
      <section className="hero-banner">
        <div className="hero-overlay" />
        <div className="hero-content">
          <div className="hero-tags">
            <span className="tag-imax">Exclusiv în IMAX</span>
            <span className="tag-imax tag-plain">Sală 4DX</span>
            <span className="tag-imax tag-plain">Sunet 12.1 canale</span>
          </div>
          <h1 className="hero-title">DUNE: PART THREE</h1>
          <p className="hero-subtitle">
            Trăiește experiența supremă în Corpul N Brașov. Cel mai mare ecran curbat, efecte ambientale 4DX și fotolii VIP din piele complet rabatabile.
          </p>
          <div className="hero-btns">
            <button type="button" className="btn-cinema" onClick={() => movies[0] && handleOpenMovie(movies[0])}>
              Rezervă bilete
            </button>
            <button type="button" className="btn-outline-cc" onClick={() => navigate("/imax")}>
              Descoperă sala IMAX
            </button>
          </div>
        </div>
      </section>

      <div className="section-title-row" ref={programRef}>
        <h2>Program filme</h2>
        <span className="result-count">
          {results.length} {results.length === 1 ? "film" : "filme"}
        </span>
      </div>

      <div className="filter-bar">
        <div className="filters-container">
          <div className="filter-group">
            <label className="field-label" htmlFor="filter-search">Titlul filmului</label>
            <div className="search-box">
              <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
              <input
                id="filter-search"
                type="text"
                placeholder="Ex: Dune, Avengers, Minions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="filter-group">
            <DatePicker id="filter-date" label="Data" value={showDate} today={now.today} onChange={setShowDate} />
          </div>
        </div>

        <div className="filter-group">
          <span className="field-label">Format</span>
          <div className="format-tabs-bar" role="group" aria-label="Filtrare: Format">
            {FORMAT_TABS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={selectedFormat === f.id}
                className={`format-tab ${selectedFormat === f.id ? "active" : ""}`}
                onClick={() => setSelectedFormat(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <div className="location-section is-message">
          <p>Nu există proiecții pentru filtrele alese în {dateLabel(showDate).toLowerCase()}.</p>
        </div>
      ) : (
        <section className="movies-grid" aria-label="Lista de filme">
          {results.map(({ movie, shows }) => (
            <MovieCard key={movie.id} movie={movie} shows={shows} onOpenMovie={handleOpenMovie} />
          ))}
        </section>
      )}

      <section className="location-section">
        <div className="location-header">
          <div>
            <h2>Cum ajungi la noi</h2>
            <p>Corpul N — Universitatea Transilvania (Lângă Modarom, Bulevardul Eroilor)</p>
            <p>Multiplex cu {Object.keys(HALLS).length} săli: IMAX, 4DX, 3D, 2D și VIP Lounge.</p>
          </div>
          <div className="external-links">
            <a
              href="https://www.google.com/maps/dir//Corpul+N+Universitatea+Transilvania+Brasov"
              target="_blank"
              rel="noreferrer"
              className="ext-btn"
            >
              <i className="fa-solid fa-diamond-turn-right" aria-hidden="true" /> Navighează cu Google Maps
            </a>
          </div>
        </div>
        <div className="map-container">
          <iframe
            src="https://maps.google.com/maps?q=Corpul%20N%20Universitatea%20Transilvania%20Brasov&t=&z=17&ie=UTF8&iwloc=&output=embed"
            width="100%"
            height="380"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            title="Harta Locație Cinema NIII7 Corpul N Brașov"
          />
        </div>
      </section>
    </main>
  );
}
