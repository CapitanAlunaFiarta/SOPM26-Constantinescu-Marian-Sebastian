import React, { useEffect, useRef, useState } from "react";
import { FORMAT_PRICES, HALLS, hallCapacity, showFormat } from "../data/catalog";

const ARROWS = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };

/** Un spațiu pentru fotoliu rulant ocupă lățimea a două scaune. */
const blockSpan = (block) => (block.wheelchair ? 2 : block.seats.length);

const freeSeats = (hall, occupied) =>
  hall.layout.flatMap(({ row, blocks }) =>
    blocks.flatMap((b) => b.seats.map((s) => ({ id: `R${row}L${s.number}`, row, col: s.col })))
  ).filter((s) => !occupied.has(s.id));

/** Cel mai apropiat loc liber în direcția săgeții apăsate. */
function neighbour(seats, from, [rowStep, colStep]) {
  if (colStep) {
    const ahead = seats.filter((s) => s.row === from.row && (s.col - from.col) * colStep > 0);
    return ahead.sort((a, b) => (a.col - b.col) * colStep)[0];
  }
  const ahead = seats.filter((s) => (s.row - from.row) * rowStep > 0);
  return ahead.sort((a, b) => (a.row - b.row) * rowStep || Math.abs(a.col - from.col) - Math.abs(b.col - from.col))[0];
}

export default function SeatMap({
  hall = HALLS[10],
  format = showFormat(hall),
  occupiedSeats = [],
  selectedSeats = [],
  onToggleSeat,
  formatPrice = (ron) => `${ron} RON`
}) {
  const scrollRef = useRef(null);
  const stageRef = useRef(null);
  const tipRef = useRef(null);
  const [focusSeat, setFocusSeat] = useState("");
  const occupied = new Set(occupiedSeats);
  const selected = new Set(selectedSeats.map((s) => s.id));
  const free = freeSeats(hall, occupied);
  const price = FORMAT_PRICES[format];
  const hasWheelchair = hall.layout.some((r) => r.blocks.some((b) => b.wheelchair));
  // Cu Tab se intră o singură dată pe hartă; între locuri se merge cu săgețile.
  const tabStop = (free.find((s) => s.id === focusSeat) || free.find((s) => selected.has(s.id)) || free[0])?.id;

  // Sălile late depășesc ecranul telefonului; pornim din mijloc.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [hall.id]);

  function hideTip() {
    tipRef.current.hidden = true;
  }

  function showTip(target) {
    const seat = target.closest(".seat");
    if (!seat || seat.disabled) return hideTip();
    const tip = tipRef.current;
    const stage = stageRef.current.getBoundingClientRect();
    const box = seat.getBoundingClientRect();
    tip.firstChild.textContent = seat.dataset.place;
    tip.style.left = `${box.left + box.width / 2 - stage.left}px`;
    tip.style.top = `${box.top - stage.top}px`;
    tip.hidden = false;
  }

  function handleKeyDown(e) {
    const direction = ARROWS[e.key];
    const from = direction && free.find((s) => s.id === e.target.dataset?.seat);
    if (!from) return;
    e.preventDefault();
    const next = neighbour(free, from, direction);
    if (!next) return;
    setFocusSeat(next.id);
    scrollRef.current.querySelector(`[data-seat="${next.id}"]`).focus();
  }

  function renderSeat(row, number, wheelchair) {
    const id = `R${row}L${number}`;
    const isOccupied = occupied.has(id);
    const isSelected = selected.has(id);
    const state = isOccupied ? "ocupat" : isSelected ? "selectat" : "disponibil";
    return (
      <button
        key={id}
        type="button"
        disabled={isOccupied}
        tabIndex={id === tabStop ? 0 : -1}
        data-seat={id}
        data-place={`Rândul ${row}, locul ${number}`}
        aria-label={`Loc ${id} ${wheelchair ? "pentru fotoliu rulant " : ""}${price} RON ${state}`}
        aria-pressed={isSelected}
        className={`seat ${wheelchair ? "wheelchair" : ""} ${isSelected ? "selected" : ""} ${isOccupied ? "occupied" : ""}`}
        onClick={() => {
          setFocusSeat(id);
          onToggleSeat({ id, row, col: number, price });
        }}
      >
        {wheelchair ? <i className="fa-solid fa-wheelchair" aria-hidden="true" /> : <span aria-hidden="true">{number}</span>}
      </button>
    );
  }

  return (
    <div className={`cinema-section hall-${hall.kind}`}>
      <div className="auditorium-header">
        <div>
          <h2>Sala {hall.id} · {format}</h2>
          <p>{hall.description}</p>
        </div>
        <p className="auditorium-free">
          <strong>{free.length}</strong> locuri libere din {hallCapacity(hall)}
        </p>
      </div>

      <div className="seat-stage" ref={stageRef}>
        <div className="screen-wrapper" aria-hidden="true">
          <div className="cinema-screen" />
          <span>Ecran</span>
        </div>

        <p className="sr-only" id="seat-map-help">Mergi între locuri cu săgețile și alege cu Enter sau Space.</p>
        <div
          className="seats-container"
          role="group"
          aria-label="Harta locurilor din sală"
          aria-describedby="seat-map-help"
          ref={scrollRef}
          style={{ "--cols": hall.cols }}
          onKeyDown={handleKeyDown}
          onPointerOver={(e) => e.pointerType === "mouse" && showTip(e.target)}
          onPointerLeave={hideTip}
          onFocus={(e) => e.target.matches(":focus-visible") && showTip(e.target)}
          onBlur={hideTip}
          onScroll={hideTip}
        >
          {hall.layout.map(({ row, walkway, blocks }) => (
            <div
              key={row}
              className={`row ${walkway ? "after-walkway" : ""}`}
              style={walkway ? { "--walkway": walkway } : undefined}
              role="group"
              aria-label={`Rândul ${row}`}
            >
              <div className="seat-grid">
                {blocks.map((block) => (
                  <div
                    key={block.start}
                    className="seat-block"
                    style={{ gridColumn: `${block.start + 1} / span ${blockSpan(block)}` }}
                  >
                    {block.seats.map((s) => renderSeat(row, s.number, block.wheelchair))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="seat-tip" ref={tipRef} aria-hidden="true" hidden>
          <b /> <span>{formatPrice(price)}</span>
        </div>
      </div>

      <ul className="legend">
        <li>
          <div className="seat" aria-hidden="true" /> Liber
        </li>
        <li>
          <div className="seat selected" aria-hidden="true" /> Locul tău
        </li>
        <li>
          <div className="seat occupied" aria-hidden="true" /> Ocupat
        </li>
        {hasWheelchair && (
          <li>
            <div className="seat wheelchair" aria-hidden="true">
              <i className="fa-solid fa-wheelchair" />
            </div>{" "}
            Spațiu pentru fotoliu rulant
          </li>
        )}
      </ul>
    </div>
  );
}
