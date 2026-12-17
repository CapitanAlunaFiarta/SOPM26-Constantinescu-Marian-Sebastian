import React, { useState, useEffect, useCallback, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import BrandLogo from "./BrandLogo";
import WheelIcon from "./WheelIcon";
import { useCinema } from "../context/CinemaContext";
import { WHEEL_PERCENTS } from "../data/catalog";
import { useModalA11y } from "../hooks/useModalA11y";

const SPIN_DURATION_MS = 5200;
const TURNS = 6;
// Fiecare premiu apare de același număr de ori, deci roata arată șansele reale.
const SEGMENTS = Array.from({ length: 4 }, () => WHEEL_PERCENTS).flat();
const SEGMENT_ANGLE = 360 / SEGMENTS.length;
const segmentCenter = (index) => index * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
const segmentAt = (rotation) => Math.floor((((-rotation % 360) + 360) % 360) / SEGMENT_ANGLE);

const polar = (radius, deg) => {
  const a = (deg * Math.PI) / 180;
  return [200 + radius * Math.sin(a), 200 - radius * Math.cos(a)].map((n) => n.toFixed(2)).join(" ");
};
const SEGMENT_PATH = `M200 200L${polar(169, 0)}A169 169 0 0 1 ${polar(169, SEGMENT_ANGLE)}Z`;

function isTypingTarget(element) {
  if (!element) return false;
  const tag = element.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable;
}

/** Săgeata e împinsă de fiecare știft care trece pe sub ea, apoi revine. */
function usePointerTicks(isSpinning, diskRef, pointerRef) {
  useEffect(() => {
    if (!isSpinning) return undefined;
    const pointer = pointerRef.current;
    let lean = 0;
    let frame = requestAnimationFrame(function tick() {
      const matrix = diskRef.current && /matrix\(([^,]+), ([^,]+)/.exec(getComputedStyle(diskRef.current).transform);
      if (matrix) {
        const angle = (Math.atan2(Number(matrix[2]), Number(matrix[1])) * 180) / Math.PI;
        const sincePeg = (angle + 360) % SEGMENT_ANGLE;
        const push = sincePeg < 8 ? 6 + sincePeg * 2.4 : 0;
        lean = Math.max(push, lean * 0.78);
        pointer.style.transform = `rotate(${-lean}deg)`;
      }
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (pointer) pointer.style.transform = "";
    };
  }, [isSpinning, diskRef, pointerRef]);
}

export default function WheelModal() {
  const { isWheelOpen, setIsWheelOpen, wheelToday, wheelReward, spinWheel } = useCinema();
  const navigate = useNavigate();
  const isBooking = useLocation().pathname.startsWith("/film/");
  // La redeschidere, roata arată premiul de azi; altfel stă pe cel mai mare.
  const [rotation, setRotation] = useState(() => -segmentCenter(SEGMENTS.indexOf(wheelToday?.percent ?? Math.max(...WHEEL_PERCENTS))));
  const [isSpinning, setIsSpinning] = useState(false);
  const [error, setError] = useState("");
  const spinTimerRef = useRef(null);
  const diskRef = useRef(null);
  const pointerRef = useRef(null);

  const closeWheel = useCallback(() => setIsWheelOpen(false), [setIsWheelOpen]);
  const dialogRef = useModalA11y(isWheelOpen, closeWheel);
  usePointerTicks(isSpinning, diskRef, pointerRef);

  async function handleSpin() {
    if (isSpinning || wheelToday) return;
    setIsSpinning(true);
    setError("");
    const res = await spinWheel();
    if (res.status === "error") {
      setIsSpinning(false);
      setError("Roata nu este disponibilă acum. Încearcă din nou mai târziu.");
      return;
    }
    // Segmentul câștigat se oprește sub săgeată, nu de fiecare dată exact la mijloc.
    const offset = (Math.random() - 0.5) * SEGMENT_ANGLE * 0.4;
    setRotation((prev) => prev - (prev % 360) + 360 * TURNS - segmentCenter(SEGMENTS.indexOf(res.percent)) + offset);
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    clearTimeout(spinTimerRef.current);
    spinTimerRef.current = setTimeout(() => setIsSpinning(false), reducedMotion ? 0 : SPIN_DURATION_MS);
  }

  function chooseFilm() {
    closeWheel();
    if (!isBooking) navigate("/");
  }

  useEffect(() => () => clearTimeout(spinTimerRef.current), []);

  useEffect(() => {
    if (isWheelOpen) return;
    setError("");
    setIsSpinning(false);
    clearTimeout(spinTimerRef.current);
  }, [isWheelOpen]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (typeof e.key !== "string" || e.key.toLowerCase() !== "g") return;
      if (isTypingTarget(document.activeElement) || document.querySelector(".modal-open")) return;
      setIsWheelOpen(true);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setIsWheelOpen]);

  if (!isWheelOpen) return null;

  const hasWon = Boolean(wheelReward) && !isSpinning;
  const winner = hasWon ? segmentAt(rotation) : -1;

  let message = error || "Ai o învârtire gratuită azi.";
  if (isSpinning) message = "Se învârte roata...";
  else if (hasWon) message = "Se aplică automat la următoarea ta comandă de azi.";
  else if (wheelToday) message = "Ai folosit deja reducerea de azi. Revino mâine pentru o nouă învârtire.";

  return (
    <div className="modal modal-open">
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-label="Roata Norocului"
        tabIndex={-1}
        ref={dialogRef}
      >
        <div className="modal-header-cc">
          <h2>
            <WheelIcon /> Roata Norocului
          </h2>
          <p>Câștigi 5%, 10% sau 15% reducere la comandă.</p>
        </div>

        <div className="wheel" aria-hidden="true">
          <div className="wheel-rim" />
          <div className="wheel-disc">
            <div
              className={`wheel-circle ${hasWon ? "has-winner" : ""}`}
              data-testid="wheel-circle"
              ref={diskRef}
              style={{ transform: `rotate(${rotation}deg)`, transitionDuration: `${SPIN_DURATION_MS}ms` }}
            >
              <svg viewBox="0 0 400 400">
                <circle cx="200" cy="200" r="170" fill="#0c0c0d" />
                {SEGMENTS.map((percent, i) => (
                  <g
                    key={i}
                    className={`wheel-seg is-${percent} ${i === winner ? "is-winner" : ""}`}
                    transform={`rotate(${i * SEGMENT_ANGLE} 200 200)`}
                  >
                    <path d={SEGMENT_PATH} />
                    <text x="200" y="76" transform={`rotate(${SEGMENT_ANGLE / 2} 200 200)`}>
                      {percent}%
                    </text>
                    <circle cx="200" cy="17" r="5" />
                  </g>
                ))}
              </svg>
            </div>
          </div>
          <div className="wheel-light" />
          <div className="wheel-hub">
            <BrandLogo />
          </div>
          <svg className="wheel-pointer" viewBox="0 0 40 60" ref={pointerRef}>
            <path d="M20 57 7.5 20a13.5 13.5 0 1 1 25 0Z" />
            <circle cx="20" cy="15" r="4.5" />
          </svg>
        </div>

        <div role="status" className="wheel-result">
          {hasWon && <strong>Ai câștigat {wheelReward.percent}% reducere</strong>}
          <p className={error ? "is-error" : ""}>{message}</p>
        </div>

        <div className="modal-buttons">
          {!(hasWon && isBooking) && (
            <button type="button" className="btn-cancel" onClick={closeWheel}>
              Închide
            </button>
          )}
          {hasWon ? (
            <button type="button" className="btn-cinema" onClick={chooseFilm}>
              {isBooking ? "Continuă rezervarea" : "Alege un film"}
            </button>
          ) : (
            <button type="button" className="btn-cinema" disabled={isSpinning || Boolean(wheelToday)} onClick={handleSpin}>
              {isSpinning ? "Se învârte..." : wheelToday ? "Revino mâine" : "Învârte roata"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}