import React from "react";
import { useScrollStage } from "../hooks/useScrollStage";

export const STANDARD_RATIO = 2.39;
export const LASER_RATIO = 1.43;

const IMAGE = "https://image.tmdb.org/t/p/original/Ab0xvjvnZIbqKUItfX08jf1qH17.jpg";

const FORMATS = [
  { ratio: STANDARD_RATIO, name: "Cinema obișnuit" },
  { ratio: 1.9, name: "IMAX cu un proiector" },
  { ratio: LASER_RATIO, name: "IMAX cu laser dublu" }
];

/** Cât din înălțimea ecranului 1.43:1 ocupă un format, la aceeași lățime. */
const shareOf = (ratio) => LASER_RATIO / ratio;
const MIN_SHARE = shareOf(STANDARD_RATIO);
const progressOf = (ratio) => (shareOf(ratio) - MIN_SHARE) / (1 - MIN_SHARE);
export const extraImage = (ratio) => Math.round((STANDARD_RATIO / ratio - 1) * 100);

/** Ecranul pornește de la 2.39:1 și se înalță până la 1.43:1 pe măsură ce derulezi. */
export default function ImaxScreenReveal() {
  const { trackRef, stickyRef, progress, goTo } = useScrollStage();
  const share = MIN_SHARE + (1 - MIN_SHARE) * progress;
  const current = FORMATS.findLastIndex((f) => progress >= progressOf(f.ratio) - 0.02);

  return (
    <section className="reveal-track" ref={trackRef} aria-labelledby="reveal-title">
      <div className="reveal-sticky" ref={stickyRef}>
        <div className="reveal-frame" aria-hidden="true">
          <div
            className="reveal-image"
            style={{ backgroundImage: `url('${IMAGE}')`, clipPath: `inset(${((1 - share) / 2) * 100}% 0)` }}
          />
        </div>
        <div className="reveal-side">
          <h2 id="reveal-title">Aceeași lățime, mai multă imagine</h2>
          <ol>
            {FORMATS.map((f, i) => (
              <li key={f.ratio}>
                <button
                  type="button"
                  className={i === current ? "active" : ""}
                  aria-pressed={i === current}
                  onClick={() => goTo(progressOf(f.ratio))}
                >
                  <b>{f.ratio.toFixed(2)}:1</b>
                  <span>{f.name}</span>
                  <small>{extraImage(f.ratio) > 0 ? `+${extraImage(f.ratio)}% imagine` : "banda lată clasică"}</small>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
