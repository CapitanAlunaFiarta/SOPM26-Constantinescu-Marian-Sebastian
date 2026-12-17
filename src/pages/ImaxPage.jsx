import React from "react";
import { FORMAT_PRICES, HALLS, hallCapacity } from "../data/catalog";
import { useCinema } from "../context/CinemaContext";
import HallShows from "../components/HallShows";
import ImaxScreenReveal, { LASER_RATIO, STANDARD_RATIO } from "../components/ImaxScreenReveal";
import ImaxSoundMap from "../components/ImaxSoundMap";

const HALL = HALLS[10];
const SCREEN_WIDTH = 24;
const IMAX_HEIGHT = SCREEN_WIDTH / LASER_RATIO;
const STANDARD_HEIGHT = SCREEN_WIDTH / STANDARD_RATIO;

const FILM_NOTES = {
  9: "filmat integral cu camere IMAX",
  11: "filmat parțial cu camere IMAX"
};

/** Siluetă cu înălțimea dată în metri; în desen, 1 m = 10 unități. */
function Person({ x, height }) {
  const h = height * 10;
  return (
    <g className="scale-person" transform={`translate(${x} ${200 - h}) scale(${h / 100})`}>
      <circle cx="0" cy="8" r="8" />
      <path d="M-14 30a11 11 0 0 1 11-11h6a11 11 0 0 1 11 11v26a4 4 0 0 1-7 0V36h-1v60a5 5 0 0 1-10 0V62a1 1 0 0 0-2 0v34a5 5 0 0 1-9 0V36h-1v20a4 4 0 0 1-8 0z" transform="translate(1.5 0)" />
    </g>
  );
}

function ScaleSection() {
  const top = 190 - IMAX_HEIGHT * 10;
  const standardTop = 190 - STANDARD_HEIGHT * 10;

  return (
    <section className="hall-section hall-split" aria-labelledby="scale-title">
      <svg className="scale-drawing" viewBox="0 0 312 216" aria-hidden="true">
        <rect className="scale-screen" x="30" y={top} width="240" height={IMAX_HEIGHT * 10} />
        <rect className="scale-standard" x="30" y={standardTop} width="240" height={STANDARD_HEIGHT * 10} />
        <text x="150" y={standardTop + 15} textAnchor="middle">2.39:1, {Math.round(STANDARD_HEIGHT)} m</text>
        <text className="is-strong" x="150" y={top + 17} textAnchor="middle">IMAX 1.43:1, {Math.round(IMAX_HEIGHT)} m</text>
        <path className="scale-line" d={`M282 ${top}V190M278 ${top}h8M278 190h8`} />
        <path className="scale-ground" d="M0 200H312" />
        <Person x={116} height={1.78} />
        <Person x={128} height={1.65} />
        <Person x={138} height={1.2} />
      </svg>
      <div>
        <h2 id="scale-title">Cât un bloc cu cinci etaje</h2>
        <p className="hall-text">
          Ecranul din sala 10 are {SCREEN_WIDTH} m lățime și aproape {Math.round(IMAX_HEIGHT)} m înălțime. Oamenii din desen sunt la aceeași scară.
        </p>
        <p className="hall-text">
          Cu un singur proiector, imaginea s-ar opri la 1.90:1. Cele două proiectoare laser 4K umplu ecranul până sus.
        </p>
      </div>
    </section>
  );
}

export default function ImaxPage() {
  const { formatPrice } = useCinema();

  return (
    <main className="view-page hall-page">
      <header className="hall-intro">
        <h1>IMAX cu laser</h1>
        <p>
          Două proiectoare laser 4K și un ecran care îți umple privirea de jos până sus. Sala 10 are {hallCapacity(HALL)} de locuri, iar biletul costă {formatPrice(FORMAT_PRICES.IMAX)}.
        </p>
        <a className="btn-cinema" href="#filme">Alege o oră</a>
      </header>
      <ImaxScreenReveal />
      <ScaleSection />
      <ImaxSoundMap />
      <HallShows format="IMAX" notes={FILM_NOTES} />
    </main>
  );
}