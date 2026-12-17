import React from "react";
import { FORMAT_PRICES, HALLS, hallCapacity } from "../data/catalog";
import { useCinema } from "../context/CinemaContext";
import HallShows from "../components/HallShows";

const HALL = HALLS[11];
const LOUNGE_MINUTES = 30;

/** "20:00" -> "19:30", ora la care se deschide lounge-ul pentru proiecția respectivă. */
function loungeTime(time) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m - LOUNGE_MINUTES;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function VipSeats() {
  return (
    <figure>
      <div className="vip-map" role="img" aria-label={`Harta sălii VIP: ${hallCapacity(HALL)} de locuri pe ${HALL.rows} rânduri`}>
        <span className="vip-map-screen" />
        {HALL.layout.map(({ row, blocks }) => (
          <div key={row} className="vip-map-row">
            {blocks.map((block) => (
              <span
                key={block.start}
                className={block.wheelchair ? "is-wheelchair" : ""}
                style={{ gridColumn: `${block.start + 1} / span ${block.wheelchair ? 2 : block.seats.length}` }}
              >
                {block.seats.map((s) => <i key={s.number} />)}
              </span>
            ))}
          </div>
        ))}
      </div>
      <figcaption className="vip-map-note">Locul marcat cu portocaliu este pentru fotoliu rulant.</figcaption>
    </figure>
  );
}

export default function VipLoungePage() {
  const { formatPrice } = useCinema();

  return (
    <main className="view-page hall-page">
      <header className="hall-split is-even">
        <div className="hall-intro">
          <h1>Filmul începe în lounge</h1>
          <p>
            Vii mai devreme, mănânci ceva, apoi te întinzi într-un fotoliu din piele. Sala 11 are doar {hallCapacity(HALL)} de locuri, iar biletul costă {formatPrice(FORMAT_PRICES.VIP)}.
          </p>
          <a className="btn-cinema" href="#filme">Alege o oră</a>
        </div>
        <VipSeats />
      </header>

      <section className="hall-section" aria-labelledby="vip-included">
        <h2 id="vip-included">Inclus în bilet</h2>
        <dl className="vip-included">
          <div>
            <dt>Lounge-ul, cu {LOUNGE_MINUTES} de minute înainte</dt>
            <dd>La un film de la 20:00, te așteptăm de la {loungeTime("20:00")}.</dd>
          </div>
          <div>
            <dt>Popcorn, nachos și răcoritoare</dt>
            <dd>Cât vrei, înainte de film.</dd>
          </div>
          <div>
            <dt>Fotoliu din piele, complet rabatabil</dt>
            <dd>Cu măsuță proprie la fiecare loc.</dd>
          </div>
        </dl>
      </section>

      <HallShows format="VIP" />
    </main>
  );
}