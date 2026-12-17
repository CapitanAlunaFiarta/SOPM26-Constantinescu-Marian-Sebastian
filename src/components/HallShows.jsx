import React from "react";
import { Link } from "react-router-dom";
import { addDays, isShowOpen } from "../data/catalog";
import { useCinema } from "../context/CinemaContext";

/** Filmele unui format, cu orele pe care se poate apăsa direct. După ultimul film de azi arată programul de mâine. */
export default function HallShows({ format, notes = {} }) {
  const { movies, now } = useCinema();

  const openShows = (day) =>
    movies
      .map((movie) => ({
        movie,
        shows: movie.showtimes.filter((s) => s.format === format && isShowOpen(day, s.time, now))
      }))
      .filter(({ shows }) => shows.length > 0);

  const today = openShows(now.today);
  const list = today.length > 0 ? today : openShows(addDays(now.today, 1));

  return (
    <section className="hall-section" id="filme" aria-labelledby="hall-shows-title">
      <h2 id="hall-shows-title">
        {today.length > 0 ? "Azi" : "Mâine"} în {format}
      </h2>
      {list.length === 0 ? (
        <p className="hall-text">Nu sunt proiecții {format} programate acum.</p>
      ) : (
        <ul className="hall-shows">
          {list.map(({ movie, shows }) => (
            <li key={movie.id}>
              <img src={movie.poster} alt="" loading="lazy" width="84" height="126" />
              <div>
                <h3>{movie.title}</h3>
                <p>
                  {movie.duration} min · {movie.age}
                  {notes[movie.id] ? ` · ${notes[movie.id]}` : ""}
                </p>
                <div className="show-chips">
                  {shows.map((s) => (
                    <Link
                      key={`${s.time}-${s.hall}`}
                      className="show-chip"
                      to={`/film/${movie.id}?${new URLSearchParams({ ora: s.time, sala: s.hall })}`}
                      aria-label={`${movie.title}, ora ${s.time}, sala ${s.hall}`}
                    >
                      <b>{s.time}</b> Sala {s.hall}
                    </Link>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
