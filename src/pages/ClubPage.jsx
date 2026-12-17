import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCinema } from "../context/CinemaContext";
import { FORMAT_PRICES, LOYALTY_TIERS, SNACK_MENUS, priceOrder } from "../data/catalog";
import { saveMemberName } from "../services/backend";
import BrandLogo from "../components/BrandLogo";
import { pointsText } from "../utils/money";

/** Barele pline arată nivelul, iar bara următoare se umple cu puncte. */
const levelBars = (level, filled = 0) =>
  LOYALTY_TIERS.map((t) => (t.level <= level ? 100 : t.level === level + 1 ? filled : 0));

/** Ce primești la un nivel, pe scurt. */
const perks = (tier) =>
  [
    `−${tier.snackPercent}% la snack bar`,
    tier.ticketPercent && `−${tier.ticketPercent}% la bilete`,
    tier.freeRefill && "refill gratuit la sucul mare"
  ].filter(Boolean);

const levelLabel = (level) => `NIII7, nivel ${level} din ${LOYALTY_TIERS.length}`;

function MemberCard({ name, points, tier }) {
  const [light, setLight] = useState(null);

  function handleMove(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const toEdge = (value) => Math.max(-1, Math.min(1, value * 2 - 1)).toFixed(2);
    setLight({ "--tx": toEdge((e.clientX - box.left) / box.width), "--ty": toEdge((e.clientY - box.top) / box.height) });
  }

  const release = () => setLight(null);

  return (
    <div className="member-card-stage" onPointerMove={handleMove} onPointerLeave={release} onPointerCancel={release}>
      <div className={`member-card tier-${tier.id} ${light ? "is-held" : ""}`} style={light || undefined} data-testid="member-card">
        <span className="member-card-edge" aria-hidden="true" />
        <span className="member-card-edge" aria-hidden="true" />
        <span className="metal" aria-hidden="true">
          <span key={tier.id} className="metal-sweep" />
        </span>
        <div className="member-card-body">
          <div className="member-card-row">
            <span>CINEMA</span>
            <span>Nivel {tier.level}</span>
          </div>
          <BrandLogo bars={levelBars(tier.level, tierProgress(points, tier))} label={levelLabel(tier.level)} />
          <div className="member-card-row">
            <div>
              <strong className="member-card-name">{name}</strong>
              <span>−{tier.snackPercent}% snack bar{tier.ticketPercent ? `, −${tier.ticketPercent}% bilete` : tier.freeRefill ? ", refill gratuit" : ""}</span>
            </div>
            <div className="member-card-points">
              <strong>{points}</strong>
              <span>puncte</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Cât la sută din drumul spre nivelul următor este parcurs. */
const tierProgress = (points, tier) =>
  tier.nextAt ? Math.round(((points - tier.minPoints) / (tier.nextAt - tier.minPoints)) * 100) : 0;

function Progress({ points, tier }) {
  if (!tier.nextAt) {
    return <p className="member-progress-text">Ai nivelul maxim: {perks(tier).join(", ")}.</p>;
  }
  const next = LOYALTY_TIERS.find((t) => t.minPoints === tier.nextAt);
  const missing = tier.nextAt - points;
  return (
    <>
      <div
        className="member-progress"
        role="progressbar"
        aria-label={`Progres spre nivelul ${next.level}`}
        aria-valuemin={tier.minPoints}
        aria-valuemax={tier.nextAt}
        aria-valuenow={points}
      >
        <span style={{ width: `${tierProgress(points, tier)}%` }} />
      </div>
      <p className="member-progress-text">
        Încă <b>{pointsText(missing)}</b> până la nivelul {next.level}: {perks(next).join(", ")}.
      </p>
    </>
  );
}

const DUO = SNACK_MENUS.find((m) => m.id === "duo");
/** O seară obișnuită, ca punctele să însemne ceva concret. */
const EXAMPLE_POINTS = priceOrder({ ticketsTotal: 2 * FORMAT_PRICES.IMAX, snacksTotal: DUO.price, tier: LOYALTY_TIERS[0] }).points;

const BENEFITS = [
  { label: "Puncte necesare", value: (t) => t.minPoints },
  { label: "Snack bar", value: (t) => `−${t.snackPercent}%` },
  { label: "Refill la sucul mare", value: (t) => (t.freeRefill ? "Gratuit" : "nu") },
  { label: "Bilete", value: (t) => (t.ticketPercent ? `−${t.ticketPercent}%` : "preț întreg") }
];

function Levels({ current }) {
  const mark = (t) => (t.id === current ? "current" : undefined);
  return (
    <section className="levels-section" aria-labelledby="levels-title">
      <h2 id="levels-title" className="levels-title">Ce primești la fiecare nivel</h2>
      <table className="levels">
        <thead>
          <tr>
            <td />
            {LOYALTY_TIERS.map((t) => (
              <th key={t.id} scope="col" className={mark(t)}>
                <span className={`tier-mini tier-${t.id}`} aria-hidden="true">
                  <span className="metal" />
                  <BrandLogo bars={levelBars(t.level)} />
                </span>
                Nivel {t.level}
                {t.id === current && <small>nivelul tău</small>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BENEFITS.map(({ label, value }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {LOYALTY_TIERS.map((t) => (
                <td key={t.id} className={mark(t)}>{value(t)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="levels-note">
        Două bilete IMAX și un {DUO.name} aduc {pointsText(EXAMPLE_POINTS)}. Punctele nu expiră și nu se consumă, deci nivelul nu scade niciodată.
      </p>
    </section>
  );
}

function RenameForm({ current }) {
  const { getToken, refreshLoyalty } = useCinema();
  const [name, setName] = useState(current.includes("@") ? "" : current);
  const [note, setNote] = useState(null);

  async function submit(e) {
    e.preventDefault();
    const ok = await saveMemberName(await getToken(), name.trim());
    if (ok) await refreshLoyalty();
    setNote(ok ? { ok, text: "Numele de pe card a fost salvat." } : { ok, text: "Numele nu a putut fi salvat." });
  }

  return (
    <form onSubmit={submit} className="member-rename">
      <div className="input-group">
        <label htmlFor="club-rename">Numele de pe card</label>
        <input id="club-rename" type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <button type="submit" className="btn-cancel" disabled={name.trim().length < 2}>Salvează numele</button>
      {note && <p role="status" className={`promo-feedback ${note.ok ? "ok" : "err"}`}>{note.text}</p>}
    </form>
  );
}

export default function ClubPage() {
  const navigate = useNavigate();
  const { member, session, serverStatus } = useCinema();
  const shownTier = member?.tier || LOYALTY_TIERS[0];

  return (
    <main className="view-page">
      <div className="section-title-row">
        <h1 className="section-heading">Card de membru</h1>
      </div>

      <div className="club-layout">
        <MemberCard name={member?.name || "Numele tău"} points={member?.points || 0} tier={shownTier} />

        <section className="club-panel">
          {member ? (
            <>
              <h2>Salut, {member.name}</h2>
              <p className="empty-note">Primești un punct la fiecare leu plătit, pentru bilete și snack bar.</p>
              <Progress points={member.points} tier={member.tier} />
              <button type="button" className="btn-cinema" onClick={() => navigate("/")}>Vezi programul</button>
              {serverStatus === "ready" && <RenameForm key={member.name} current={member.name} />}
            </>
          ) : session ? (
            <>
              <h2>Se încarcă punctele tale</h2>
              <p className="empty-note">Dacă nu apar în câteva secunde, reîncarcă pagina.</p>
            </>
          ) : (
            <>
              <h2>Creează un cont și devii membru</h2>
              <p className="empty-note">
                Cardul este gratuit și îl primești odată cu contul. Ai {perks(LOYALTY_TIERS[0])[0]} de la prima comandă și un punct la fiecare leu plătit.
              </p>
              <div className="sim-controls">
                <button type="button" className="btn-cinema" onClick={() => navigate("/cont?nou=1")}>Creează cont</button>
                <button type="button" className="btn-outline-cc" onClick={() => navigate("/cont?card=1")}>Am deja cont</button>
              </div>
            </>
          )}
        </section>
      </div>

      <Levels current={member?.tier.id} />
    </main>
  );
}
