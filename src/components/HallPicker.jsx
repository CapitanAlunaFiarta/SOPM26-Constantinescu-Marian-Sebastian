import React from "react";
import { FORMATS, FORMAT_PRICES, HALLS, hallCapacity, hallLabel } from "../data/catalog";

const ROW_HEIGHT = 1.25;

/** Planul sălii, desenat din așezarea reală. Toate sălile au aceeași scară, deci se vede care e mai mare. */
function HallPlan({ hall }) {
  let y = 0;
  const rows = hall.layout.map(({ row, walkway, blocks }) => {
    y += walkway * ROW_HEIGHT;
    const top = y;
    y += ROW_HEIGHT;
    return blocks.map((b) => (
      <rect key={`${row}-${b.start}`} x={b.start} y={top + 2} width={(b.wheelchair ? 2 : b.seats.length) - 0.3} height="0.8" rx="0.3" />
    ));
  });
  const height = y + 2;
  return (
    <svg className="hall-plan" viewBox={`0 0 ${hall.cols} ${height}`} width={hall.cols * 2.5} height={height * 2.5} aria-hidden="true">
      <rect className="hall-plan-screen" x={hall.cols * 0.12} y="0" width={hall.cols * 0.76} height="0.7" rx="0.35" />
      {rows}
    </svg>
  );
}

/** Câte un card pentru fiecare sală și format, cu orele proiecțiilor. */
function groupByHall(shows) {
  const groups = new Map();
  for (const show of shows) {
    const key = `${show.format}-${show.hall}`;
    if (!groups.has(key)) groups.set(key, { key, hall: HALLS[show.hall], format: show.format, shows: [] });
    groups.get(key).shows.push(show);
  }
  return [...groups.values()].sort(
    (a, b) => FORMATS.indexOf(a.format) - FORMATS.indexOf(b.format) || hallCapacity(b.hall) - hallCapacity(a.hall) || a.hall.id - b.hall.id
  );
}

export default function HallPicker({ shows, selected, onSelect, formatPrice }) {
  return (
    <div className="hall-picker" role="group" aria-label="Sala și ora">
      {groupByHall(shows).map(({ key, hall, format, shows: times }) => (
        <section key={key} className={`hall-card ${times.includes(selected) ? "active" : ""}`} aria-label={hallLabel(hall, format)}>
          <header>
            <div>
              <h3>
                {format} <span>{formatPrice(FORMAT_PRICES[format])}</span>
              </h3>
              <p>Sala {hall.id} · {hallCapacity(hall)} de locuri</p>
            </div>
            <HallPlan hall={hall} />
          </header>
          <div className="hall-card-times">
            {times.map((s) => (
              <button
                key={s.time}
                type="button"
                className="hall-time"
                aria-pressed={s === selected}
                aria-label={`${s.time} ${hallLabel(hall, format)}`}
                onClick={() => onSelect(s)}
              >
                {s.time}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
