// Cele 12 canale ale sălii IMAX: de unde vine sunetul și cât de tare se aude în fiecare moment.
import { flashAt } from "./motion";

/** Poziții în metri; ecranul e la z = -26, iar locul tău la z = 2.5. */
export const SPEAKERS = {
  front: [[-15, 9.3, -25], [15, 9.3, -25], [0, 2, -25.5], [0, 18, -25.5]],
  sides: [[-15, 9.3, -18], [15, 9.3, -18]],
  rear: [[-15, 9.3, 5], [15, 9.3, 5]],
  ceiling: [[-7, 19.4, -20], [7, 19.4, -20], [-7, 19.4, -11], [7, 19.4, -11]]
};

const swell = (t, speed, shift) => 0.5 + 0.5 * Math.sin(t * speed + shift);
const smooth = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** La fiecare 8 secunde trece un avion: se aude din spate, apoi intră în imagine la JET_IN. */
export const JET_PERIOD = 8;
export const JET_IN = 2.6;

/** Sunetele dintr-o zonă la momentul t: [x, y, z, cât de tare se aud, de la 0 la 1]. */
export function soundsAt(zone, t) {
  return SPEAKERS[zone].map(([x, y, z], i) => {
    if (zone === "front") return [x, y, z, i < 2 ? 0.6 + 0.4 * swell(t, 0.8, i * 1.4) : 0.3];
    if (zone === "sides") return [x, y, z, 0.55 + 0.45 * swell(t, 1.1, i * Math.PI)];
    if (zone === "rear") {
      // Avionul crește în spatele tău, trece pe lângă tine și se stinge în depărtare, în film.
      const u = t % JET_PERIOD;
      const level = u < JET_IN ? 0.3 + 0.7 * smooth(u / 1.4) : Math.max(Math.exp((JET_IN - u) * 0.9), 0.3 * smooth(u - JET_PERIOD + 1.5));
      const far = smooth((u - 1.1) / (JET_IN - 1.1)) * (1 - smooth((u - JET_PERIOD + 2.5) / 0.8));
      return [x, y, z + (-25 - z) * far, level];
    }
    return [x, y, z, Math.min(1, 0.45 + 0.25 * swell(t, 1.3, i * 1.7) + 0.5 * flashAt(t - 0.25))];
  });
}