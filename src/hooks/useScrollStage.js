import { useEffect, useRef, useState } from "react";

// Puțin spațiu la începutul și la sfârșitul derulării, ca ambele capete să se vadă liniștit.
const HOLD = 0.1;
const clamp = (n) => Math.min(1, Math.max(0, n));

/**
 * Un panou lipit de ecran (stickyRef) într-o secțiune înaltă (trackRef).
 * `progress` merge de la 0 la 1 cât timp panoul stă pe loc; `goTo` derulează până la o valoare.
 */
export function useScrollStage() {
  const trackRef = useRef(null);
  const stickyRef = useRef(null);
  const [progress, setProgress] = useState(0);

  const range = () => trackRef.current.offsetHeight - stickyRef.current.offsetHeight;
  const stickyTop = () => parseFloat(getComputedStyle(stickyRef.current).top) || 0;

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!(range() > 0)) return;
      const raw = (stickyTop() - trackRef.current.getBoundingClientRect().top) / range();
      setProgress(clamp((raw - HOLD) / (1 - 2 * HOLD)));
    };
    const schedule = () => {
      frame = frame || requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  function goTo(target) {
    if (!(range() > 0)) {
      setProgress(target);
      return;
    }
    const start = trackRef.current.getBoundingClientRect().top + window.scrollY - stickyTop();
    window.scrollTo({ top: start + range() * (HOLD + target * (1 - 2 * HOLD)) });
  }

  return { trackRef, stickyRef, progress, goTo };
}
