import { useEffect, useRef, useState } from "react";

const prefersStill = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * Pornește o sală 3D pe canvas și o desenează doar cât timp se vede pe ecran.
 * `load(canvas)` descarcă scena și întoarce o promisiune; așa, restul site-ului rămâne ușor.
 */
export function useStage(load, sceneId) {
  const canvasRef = useRef(null);
  const loadingRef = useRef(null);
  const [stage, setStage] = useState(null);
  const [supported, setSupported] = useState(true);
  const [playing, setPlaying] = useState(() => !prefersStill());

  useEffect(() => {
    let active = true;
    loadingRef.current ??= load(canvasRef.current).catch(() => null);
    loadingRef.current.then((created) => {
      if (!active) return;
      setStage(created);
      setSupported(Boolean(created));
    });
    return () => {
      active = false;
    };
  }, [load]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stage) return undefined;

    let frame = 0;
    let last = 0;
    let visible = false;

    const tick = (now) => {
      // Pas limitat, ca scena să nu sară după ce pagina a stat în fundal.
      const settled = stage.frame(sceneId, Math.min(0.05, last ? (now - last) / 1000 : 0), playing);
      last = now;
      frame = playing || !settled ? requestAnimationFrame(tick) : 0;
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      last = 0;
      frame = visible ? requestAnimationFrame(tick) : 0;
    };

    const resize = new ResizeObserver(restart);
    resize.observe(canvas);
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      restart();
    });
    watch.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      watch.disconnect();
    };
  }, [stage, sceneId, playing]);

  return { canvasRef, supported, playing, togglePlaying: () => setPlaying((p) => !p) };
}
