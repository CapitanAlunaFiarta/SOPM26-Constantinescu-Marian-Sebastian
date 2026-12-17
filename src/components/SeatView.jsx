import React from "react";
import { viewAngle } from "../data/catalog";

/** Textul unghiului: „drept în față” sau „12° spre stânga”. */
export function sideText(side) {
  if (side === 0) return "drept în față";
  return `${Math.abs(side)}° spre ${side < 0 ? "stânga" : "dreapta"}`;
}

export default function SeatView({ hall, seatId, poster, onPickBest, note }) {
  const view = seatId ? viewAngle(hall, seatId) : null;
  const [, row, number] = /^R(\d+)L(\d+)$/.exec(seatId || "") || [];
  const transform = view
    ? `translateX(${view.side * 1.2}%) rotateY(${view.side}deg) scale(${Math.min(1.15, Math.max(0.35, view.field / 100))})`
    : undefined;

  return (
    <section className="seat-view" aria-label="Unghiul de vizionare">
      <div className="seat-view-stage" aria-hidden="true">
        <div className="seat-view-screen" style={{ transform, backgroundImage: poster ? `url(${poster})` : undefined }} />
      </div>
      <div className="seat-view-info">
        <h3>Ce vezi de pe locul tău</h3>
        <p role="status">
          {view ? (
            <>
              De pe <b>rândul {row}, locul {number}</b>: ecranul e la aproximativ {view.distance} m, {sideText(view.side)}, și îți
              ocupă {view.field}° din privire.
            </>
          ) : (
            "Alege un loc ca să vezi cum se vede ecranul de acolo, sau lasă AI-ul să aleagă."
          )}
        </p>
        <button type="button" className="btn-ai-sweetspot" onClick={onPickBest}>
          ✨ Alege locurile ideale (AI)
        </button>
        {note && <p className="seat-view-note">{note}</p>}
      </div>
    </section>
  );
}
