import React, { useEffect, useRef, useState } from "react";
import { DAYS_RO, MAX_DAYS_AHEAD, MONTHS_RO, addDays, dateLabel } from "../data/catalog";

const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0];
const monthOf = (iso) => iso.slice(0, 7);

function shiftMonth(month, delta) {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + delta);
  return d.toISOString().slice(0, 7);
}

/** Zilele lunii, cu null pentru casetele goale dinaintea zilei de 1 (săptămâna începe luni). */
export function monthGrid(month) {
  const first = new Date(`${month}-01T00:00:00Z`);
  const leading = (first.getUTCDay() + 6) % 7;
  const days = [];
  for (let iso = `${month}-01`; monthOf(iso) === month; iso = addDays(iso, 1)) days.push(iso);
  return [...Array(leading).fill(null), ...days];
}

export default function DatePicker({ id, label, value, today, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [month, setMonth] = useState(monthOf(value));
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const last = addDays(today, MAX_DAYS_AHEAD);

  useEffect(() => {
    if (!isOpen) return undefined;
    setMonth(monthOf(value));
    function handlePointer(e) {
      if (!rootRef.current?.contains(e.target)) setIsOpen(false);
    }
    function handleKey(e) {
      if (e.key !== "Escape") return;
      setIsOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, value]);

  function pick(iso) {
    onChange(iso);
    setIsOpen(false);
    buttonRef.current?.focus();
  }

  const [year, monthNumber] = month.split("-").map(Number);

  return (
    <div className="date-picker" ref={rootRef}>
      <span className="field-label" id={`${id}-label`}>{label}</span>
      <button
        type="button"
        id={id}
        ref={buttonRef}
        className="date-picker-btn"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-labelledby={`${id}-label ${id}`}
        onClick={() => setIsOpen((open) => !open)}
      >
        <i className="fa-regular fa-calendar-days" aria-hidden="true" />
        <span>{value === today ? `Azi, ${dateLabel(value).split(", ")[1]}` : dateLabel(value)}</span>
        <i className="fa-solid fa-chevron-down" aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="date-picker-panel" role="dialog" aria-label="Alege data">
          <div className="date-picker-head">
            <button
              type="button"
              aria-label="Luna precedentă"
              disabled={month <= monthOf(today)}
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
            >
              <i className="fa-solid fa-chevron-left" aria-hidden="true" />
            </button>
            <strong aria-live="polite">{MONTHS_RO[monthNumber - 1]} {year}</strong>
            <button
              type="button"
              aria-label="Luna următoare"
              disabled={month >= monthOf(last)}
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
            >
              <i className="fa-solid fa-chevron-right" aria-hidden="true" />
            </button>
          </div>
          <div className="date-picker-grid">
            {WEEK_DAYS.map((d) => (
              <span key={d} className="date-picker-dow" aria-hidden="true">{DAYS_RO[d].slice(0, 2)}</span>
            ))}
            {monthGrid(month).map((iso, i) =>
              iso ? (
                <button
                  key={iso}
                  type="button"
                  className={`date-picker-day ${iso === value ? "selected" : ""} ${iso === today ? "today" : ""}`}
                  aria-label={dateLabel(iso)}
                  aria-pressed={iso === value}
                  disabled={iso < today || iso > last}
                  onClick={() => pick(iso)}
                >
                  {Number(iso.slice(8))}
                </button>
              ) : (
                <span key={`gol-${i}`} />
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
