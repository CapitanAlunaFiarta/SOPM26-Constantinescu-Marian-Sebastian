import React from "react";
import { FORMAT_PRICES } from "../data/catalog";
import { useCinema } from "../context/CinemaContext";
import HallShows from "../components/HallShows";
import MotionScene from "../components/MotionScene";

export default function FourDxPage() {
  const { formatPrice } = useCinema();

  return (
    <main className="view-page hall-page">
      <header className="hall-intro">
        <h1>În 4DX, filmul te mișcă</h1>
        <p>
          Scaunul se înclină odată cu imaginea, iar vântul, apa și ceața ajung până la tine. Sălile 8 și 9, {formatPrice(FORMAT_PRICES["4DX"])} biletul.
        </p>
        <a className="btn-cinema" href="#filme">Alege o oră</a>
      </header>

      <MotionScene />

      <section className="hall-section hall-notes" aria-labelledby="notes-title">
        <h2 id="notes-title">Bine de știut înainte</h2>
        <dl>
          <div>
            <dt>Cât de intens e</dt>
            <dd>Depinde de film. La filmele de acțiune scaunul se mișcă des și uneori brusc, iar în scenele liniștite stă pe loc.</dd>
          </div>
          <div>
            <dt>Când e mai bine să alegi altă sală</dt>
            <dd>Dacă ești însărcinată, ai epilepsie, probleme cu spatele, gâtul sau inima, ori rău de mișcare.</dd>
          </div>
          <div>
            <dt>Cu copii mici</dt>
            <dd>Întreabă la casă înainte să cumperi biletul, pentru că scaunele nu sunt potrivite pentru orice înălțime.</dd>
          </div>
          <div>
            <dt>Ce iei cu tine</dt>
            <dd>Haine care pot prinde câțiva stropi. Băuturile le alegi cu capac.</dd>
          </div>
        </dl>
      </section>

      <HallShows format="4DX" />
    </main>
  );
}