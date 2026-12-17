import React from "react";

export const POSTER_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750" viewBox="0 0 500 750">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#1a1a1a"/><stop offset="1" stop-color="#000000"/></linearGradient></defs>' +
      '<rect width="500" height="750" fill="url(#g)"/>' +
      '<text x="250" y="360" fill="#ff751f" font-family="Arial, sans-serif" font-size="42" font-weight="700" text-anchor="middle">CINEMA NIII7</text>' +
      '<text x="250" y="410" fill="#a3a3a3" font-family="Arial, sans-serif" font-size="26" text-anchor="middle">Poster indisponibil</text>' +
      "</svg>"
  );

export default function MovieCard({ movie, shows = movie.showtimes, onOpenMovie }) {
  return (
    <article className="movie-card">
      <div className="poster-container">
        <img
          className="poster-img"
          src={movie.poster}
          alt=""
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.fallback === "1") return;
            img.dataset.fallback = "1";
            img.src = POSTER_PLACEHOLDER;
          }}
        />
        {movie.age && <span className="card-age-tag">{movie.age}</span>}
        {movie.rating && (
          <span className="card-rating-tag">
            <i className="fa-solid fa-star" aria-hidden="true" /> {movie.rating}
          </span>
        )}
      </div>
      <div className="movie-info">
        <h3>
          {/* Butonul acoperă tot cardul prin CSS; orele rămân deasupra lui. */}
          <button type="button" className="card-link" onClick={() => onOpenMovie(movie)}>
            {movie.title}
          </button>
        </h3>
        <p className="card-genre">
          {movie.genre}
          {movie.duration ? ` · ${movie.duration} min` : ""}
        </p>
        {shows.length === 0 ? (
          <p className="card-no-shows">Nu mai sunt proiecții în ziua aleasă.</p>
        ) : (
          <div className="time-badges">
            {shows.map((s) => (
              <button
                key={`${s.time}-${s.hall}`}
                type="button"
                className="time-badge"
                aria-label={`${movie.title}, ora ${s.time}, sala ${s.hall} ${s.format}`}
                onClick={() => onOpenMovie(movie, s)}
              >
                <b>{s.time}</b>
                <small>{s.format} · S{s.hall}</small>
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
