import React, { useState } from "react";
import { useStage } from "../hooks/useStage";

const SEAT = "Scaunul";
const ROOM = "Sala";

const EFFECTS = [
  { id: "tilt", from: SEAT, name: "Înclinare", text: "în față, în spate și pe lateral" },
  { id: "shake", from: SEAT, name: "Vibrații", text: "motoare, lovituri, explozii" },
  { id: "air", from: SEAT, name: "Jeturi de aer", text: "scurte, pe lângă cap" },
  { id: "spray", from: SEAT, name: "Stropi de apă", text: "fini, din față" },
  { id: "wind", from: ROOM, name: "Vânt", text: "de la adiere la furtună" },
  { id: "fog", from: ROOM, name: "Ceață", text: "joasă, lângă ecran" },
  { id: "light", from: ROOM, name: "Fulgere", text: "lumini în toată sala" },
  { id: "scent", from: ROOM, name: "Mirosuri", text: "potrivite cu scena" }
];

const MOMENTS = [
  { id: "chase", label: "Urmărire", effects: ["tilt", "shake", "air", "wind", "scent"] },
  { id: "storm", label: "Furtună", effects: ["tilt", "spray", "wind", "fog", "light"] },
  { id: "flight", label: "Zbor", effects: ["tilt", "air", "wind"] }
];

const loadHall = (canvas) => import("../scene/hall4dx").then(({ createHall4dx }) => createHall4dx(canvas));

export default function MotionScene() {
  const [momentId, setMomentId] = useState("chase");
  const { canvasRef, supported, playing, togglePlaying } = useStage(loadHall, momentId);
  const moment = MOMENTS.find((m) => m.id === momentId);

  return (
    <section className="motion-scene" aria-labelledby="motion-title">
      {supported && (
        <div className="motion-stage">
          <canvas ref={canvasRef} role="img" aria-label={`Sala 4DX în scena „${moment.label}”: scaunele se mișcă odată cu imaginea de pe ecran.`} />
        </div>
      )}
      <div className="motion-bar">
        <div className="format-tabs-bar" role="group" aria-label="Alege scena">
          {MOMENTS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`format-tab ${m.id === momentId ? "active" : ""}`}
              aria-pressed={m.id === momentId}
              onClick={() => setMomentId(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        {supported && (
          <button type="button" className="link-btn" onClick={togglePlaying}>
            {playing ? "Oprește mișcarea" : "Pornește mișcarea"}
          </button>
        )}
      </div>

      <div className="hall-effects">
        <h2 id="motion-title">Ce simți în scena „{moment.label}”</h2>
        {[SEAT, ROOM].map((from) => (
          <div key={from}>
            <h3>{from}</h3>
            <ul>
              {EFFECTS.filter((e) => e.from === from).map((e) => {
                const on = moment.effects.includes(e.id);
                return (
                  <li key={e.id} className={on ? "on" : ""}>
                    <b>{e.name}</b> {e.text}
                    {!on && <span className="sr-only"> (nu apare în această scenă)</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
