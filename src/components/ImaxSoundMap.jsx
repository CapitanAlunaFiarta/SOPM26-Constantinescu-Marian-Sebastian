import React, { useState } from "react";
import { useStage } from "../hooks/useStage";

const ZONES = [
  { id: "front", label: "Față", channels: "4 canale", text: "Vocile și muzica vin din spatele ecranului, care lasă sunetul să treacă." },
  { id: "sides", label: "Laterale", channels: "2 canale", text: "Zgomotul tunelului continuă pe lângă tine, nu se oprește la marginea ecranului." },
  { id: "rear", label: "Spate", channels: "2 canale", text: "Auzi avionul venind din urmă înainte să apară în imagine." },
  { id: "ceiling", label: "Tavan", channels: "4 canale", text: "Ploaia cade de sus, iar tunetul trece pe deasupra ta." }
];

const loadHall = (canvas) => import("../scene/hallImax").then(({ createHallImax }) => createHallImax(canvas));

/** Sala IMAX în 3D: alegi o zonă, iar liniile de lumină din pereți arată de unde vine sunetul. */
export default function ImaxSoundMap() {
  const [zoneId, setZoneId] = useState("front");
  const { canvasRef, supported, playing, togglePlaying } = useStage(loadHall, zoneId);
  const zone = ZONES.find((z) => z.id === zoneId);

  return (
    <section className="hall-section" aria-labelledby="sound-title">
      <h2 id="sound-title">Sunetul vine de unde se întâmplă acțiunea</h2>
      <p className="hall-text">Asta vezi din locul tău. Liniile de lumină arată de unde vine sunetul și cresc când se aude mai tare.</p>
      {supported && (
        <div className="motion-stage sound-stage">
          <canvas ref={canvasRef} role="img" aria-label={`Sala IMAX văzută din locul tău. Zona din care vine sunetul: ${zone.label.toLowerCase()}.`} />
        </div>
      )}
      <div className="motion-bar">
        <div className="format-tabs-bar" role="group" aria-label="Zona sălii">
          {ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              className={`format-tab ${z.id === zoneId ? "active" : ""}`}
              aria-pressed={z.id === zoneId}
              onClick={() => setZoneId(z.id)}
            >
              {z.label}
            </button>
          ))}
        </div>
        {supported && (
          <button type="button" className="link-btn" onClick={togglePlaying}>
            {playing ? "Oprește mișcarea" : "Pornește mișcarea"}
          </button>
        )}
      </div>
      <ul className="sound-zones">
        {ZONES.map((z) => (
          <li key={z.id} className={z.id === zoneId ? "on" : ""}>
            <b>{z.label}, {z.channels}</b> {z.text}
          </li>
        ))}
      </ul>
    </section>
  );
}