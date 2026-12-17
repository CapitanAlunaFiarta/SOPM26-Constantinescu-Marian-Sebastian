// Mișcarea sălii 4DX. Imaginea de pe ecran, scaunele și lumina pornesc din aceleași valori.

/** Fulger blând: o singură luminare la 6 secunde, care crește și scade lent. Niciodată stroboscopic. */
const FLASH_PERIOD = 6;
export function flashAt(t) {
  const p = (t % FLASH_PERIOD) - 2.2;
  if (p < 0 || p > 1.3) return 0;
  return p < 0.25 ? p / 0.25 : Math.pow(1 - (p - 0.25) / 1.05, 2);
}

/** roll în grade; pitch, heave și sway de la -1 la 1; shake = vibrația scaunului. */
export function motionAt(mode, t) {
  if (mode === "storm") {
    return { roll: 3.4 * Math.sin(t * 0.7), pitch: 0.9 * Math.sin(t * 0.9 + 0.8), heave: Math.sin(t * 0.9), sway: 0.35 * Math.sin(t * 0.5), shake: 0.15 };
  }
  if (mode === "flight") {
    return { roll: 5.5 * Math.sin(t * 0.42), pitch: 0.8 * Math.sin(t * 0.6), heave: 0.5 * Math.sin(t * 0.6 + 1), sway: 0.5 * Math.sin(t * 0.42), shake: 0.05 };
  }
  const curve = 0.75 * Math.sin(t * 0.6) + 0.25 * Math.sin(t * 1.5);
  return { roll: 4.2 * curve, pitch: 0.35 * Math.sin(t * 1.1), heave: 0.25 * Math.sin(t * 1.7), sway: curve, shake: 0.5 };
}
