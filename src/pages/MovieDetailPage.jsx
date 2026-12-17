import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useCinema } from "../context/CinemaContext";
import {
  FORMAT_PRICES,
  HALLS,
  MAX_SEATS_PER_ORDER,
  bestSeats,
  youtubeId,
  cartTotal,
  dateLabel,
  describeCart,
  hallLabel,
  isShowOpen,
  priceOrder,
  resolveCart,
  showKey
} from "../data/catalog";
import { fetchWikipediaSummary, buildQrValidationUrl, sendTicketEmail } from "../services/api";
import { createHold, createRemoteTicket, fetchSlotSeats, releaseHold, startCheckout } from "../services/backend";
import { createTicketId, mergeSeatLists } from "../utils/tickets";
import { ron } from "../utils/money";
import DatePicker from "../components/DatePicker";
import HallPicker from "../components/HallPicker";
import SeatMap from "../components/SeatMap";
import SeatView from "../components/SeatView";
import SnackBar from "../components/SnackBar";
import PaymentStep from "../components/PaymentStep";
import TicketSuccessModal from "../components/TicketSuccessModal";

const STEPS = ["Locuri", "Snack bar", "Plată"];

const ORDER_MESSAGES = {
  reward: "Reducerea de la roată a fost deja folosită. Verifică totalul și confirmă din nou.",
  price_changed: "Reducerea cardului tău s-a schimbat între timp. Verifică totalul și confirmă din nou.",
  show_closed: "Proiecția a început deja și nu mai poate fi rezervată.",
  hold_expired: "Rezervarea locurilor a expirat (5 minute). Continuă din nou spre plată."
};

export default function MovieDetailPage() {
  const { id } = useParams();
  const { movies } = useCinema();
  const lastFoundRef = useRef(null);

  const found = movies.find((m) => String(m.id) === String(id));
  if (found) lastFoundRef.current = found;
  const movie =
    found || (lastFoundRef.current && String(lastFoundRef.current.id) === String(id)
      ? lastFoundRef.current
      : null);

  if (!movie) return <MovieNotFound />;
  return (
    <main className="view-page">
      <MovieShowcase key={`info-${movie.id}`} movie={movie} />
      <MovieBooking key={`booking-${movie.id}`} movie={movie} />
    </main>
  );
}

function MovieNotFound() {
  const navigate = useNavigate();
  return (
    <main className="view-page">
      <div className="location-section is-message">
        <h1>Film negăsit</h1>
        <p>Filmul căutat nu există în programul curent.</p>
        <button type="button" className="btn-cinema" onClick={() => navigate("/")}>
          Înapoi la Program
        </button>
      </div>
    </main>
  );
}

function MovieShowcase({ movie }) {
  const navigate = useNavigate();
  const [wikiText, setWikiText] = useState("");
  const [wikiLoading, setWikiLoading] = useState(false);
  const wikiControllerRef = useRef(null);
  const videoId = youtubeId(movie.trailer);
  const [trailerFailed, setTrailerFailed] = useState(!movie.trailer);

  useEffect(() => () => wikiControllerRef.current?.abort(), []);

  async function handleLoadWikipedia() {
    wikiControllerRef.current?.abort();
    const controller = new AbortController();
    wikiControllerRef.current = controller;
    setWikiLoading(true);
    try {
      const summary = await fetchWikipediaSummary(movie.wiki, controller.signal);
      if (!controller.signal.aborted) setWikiText(summary);
    } catch {
      if (!controller.signal.aborted) {
        setWikiText("Nu s-au putut încărca datele live de pe Wikipedia în acest moment.");
      }
    } finally {
      if (wikiControllerRef.current === controller) setWikiLoading(false);
    }
  }

  return (
    <>
      <button type="button" className="back-btn" onClick={() => navigate("/")}>
        <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Înapoi la Program
      </button>

      <section className="movie-showcase">
        <div className="movie-header">
          <div className="showcase-badges">
            {movie.formats.map((f) => (
              <span key={f} className="badge-orange">{f}</span>
            ))}
            <span className="badge-dark">{movie.genre}</span>
            {movie.duration && <span className="badge-dark">{movie.duration} min</span>}
            {movie.age && <span className="badge-dark">{movie.age}</span>}
            {movie.rating && (
              <span className="badge-dark">
                <i className="fa-solid fa-star" aria-hidden="true" /> {movie.rating} / 10
              </span>
            )}
          </div>
          <h1 id="movie-title">{movie.title}</h1>
          <p className="movie-description">{movie.desc}</p>

          <div className="movie-api-bar">
            <a href={movie.imdb} target="_blank" rel="noreferrer" className="api-pill imdb-btn">
              <i className="fa-brands fa-imdb" aria-hidden="true" /> Pagina IMDb
            </a>
            <a
              href={`https://letterboxd.com/search/${encodeURIComponent(movie.title)}/`}
              target="_blank"
              rel="noreferrer"
              className="api-pill lb-btn"
            >
              <i className="fa-solid fa-film" aria-hidden="true" /> Letterboxd
            </a>
            <button type="button" className="api-pill wiki-btn" onClick={handleLoadWikipedia} disabled={wikiLoading}>
              <i className="fa-solid fa-globe" aria-hidden="true" /> {wikiLoading ? "Se încarcă..." : "Rezumat Wikipedia"}
            </button>
          </div>

          {wikiText && (
            <div className="wiki-box" role="status">
              {wikiText}
            </div>
          )}
        </div>

        <div className="trailer-container">
          {videoId ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
              title={`Trailer ${movie.title}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              loading="lazy"
            />
          ) : trailerFailed ? (
            <div className="trailer-fallback" role="status">
              <i className="fa-solid fa-film" aria-hidden="true" />
              <p>Trailerul pentru „{movie.title}” nu este disponibil momentan.</p>
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${movie.title} official trailer`)}`}
                target="_blank"
                rel="noreferrer"
                className="api-pill wiki-btn"
              >
                Caută trailerul pe YouTube
              </a>
            </div>
          ) : (
            <video
              src={movie.trailer}
              width="100%"
              controls
              preload="metadata"
              poster={movie.poster}
              onError={() => setTrailerFailed(true)}
            >
              Browser-ul tău nu suportă redarea video.
            </video>
          )}
        </div>
      </section>
    </>
  );
}

function MovieBooking({ movie }) {
  const [params] = useSearchParams();
  const {
    now,
    showDate,
    setShowDate,
    formatPrice,
    getOccupiedForSlot,
    recordBooking,
    getToken,
    stripeEnabled,
    serverStatus,
    connectServer,
    member,
    refreshLoyalty,
    wheelReward,
    consumeWheel,
    session
  } = useCinema();

  const [step, setStep] = useState(1);
  const [pickedShow, setPickedShow] = useState({ time: params.get("ora"), hall: Number(params.get("sala")) });
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [notice, setNotice] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [cart, setCart] = useState([]);
  const [remoteSeats, setRemoteSeats] = useState([]);
  const [hold, setHold] = useState(null);
  const [isOpening, setIsOpening] = useState(false);
  const [confirmedTicket, setConfirmedTicket] = useState(null);
  const wizardRef = useRef(null);

  // Cine a ales deja ora de pe afiș ajunge direct la alegerea locurilor.
  const cameWithShow = useRef(params.has("ora"));
  useEffect(() => {
    if (cameWithShow.current) wizardRef.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, []);

  const openShows = movie.showtimes.filter((s) => isShowOpen(showDate, s.time, now));
  const show = openShows.find((s) => s.time === pickedShow.time && s.hall === pickedShow.hall) || openShows[0] || null;
  const hall = show ? HALLS[show.hall] : null;
  const slotKey = show ? showKey(movie.id, show.hall, showDate, show.time) : "";
  const occupiedSeats = show ? mergeSeatLists(getOccupiedForSlot(slotKey, hall), remoteSeats) : [];

  const holdRef = useRef(null);
  holdRef.current = hold;
  const dropHold = useCallback(() => {
    releaseHold(holdRef.current?.holdId);
    setHold(null);
  }, []);
  useEffect(() => () => releaseHold(holdRef.current?.holdId), []);

  // Altă proiecție (aleasă de client sau pentru că ora celei vechi a trecut) înseamnă altă hartă, deci de la capăt.
  const slotRef = useRef(slotKey);
  useEffect(() => {
    if (slotRef.current === slotKey) return;
    slotRef.current = slotKey;
    dropHold();
    setSelectedSeats([]);
    setNotice("");
    setAiNote("");
    setStep(1);
  }, [slotKey, dropHold]);

  useEffect(() => {
    let stale = false;
    setRemoteSeats([]);
    if (slotKey && serverStatus === "ready") {
      fetchSlotSeats(slotKey).then((seats) => {
        if (!stale) setRemoteSeats(seats);
      });
    }
    return () => {
      stale = true;
    };
  }, [slotKey, serverStatus]);

  const cartLines = resolveCart(cart) || [];
  const ticketsTotal = selectedSeats.reduce((sum, s) => sum + s.price, 0);
  const snacksTotal = cartTotal(cartLines);
  // Aceeași sumă ca în coș și la plată: reducerile cardului de membru sunt deja scăzute.
  const subtotal = priceOrder({ ticketsTotal, snacksTotal: step === 1 ? 0 : snacksTotal, tier: member?.tier }).total;
  const seatIds = mergeSeatLists(selectedSeats.map((s) => s.id));
  const pickedSeats = [...selectedSeats].sort((a, b) => a.row - b.row || a.col - b.col);
  const bookingsClosed = serverStatus === "outdated";

  function goTo(next) {
    if (next > 1) setNotice("");
    setStep(next);
    wizardRef.current?.scrollIntoView?.({ block: "start" });
  }

  function backToSeats(message) {
    dropHold();
    setNotice(message);
    goTo(1);
  }

  function handleToggleSeat(seat) {
    const alreadySelected = selectedSeats.some((s) => s.id === seat.id);
    if (!alreadySelected && selectedSeats.length >= MAX_SEATS_PER_ORDER) {
      setNotice(`Poți rezerva cel mult ${MAX_SEATS_PER_ORDER} locuri într-o comandă.`);
      return;
    }
    setNotice("");
    setAiNote("");
    setSelectedSeats((prev) => (alreadySelected ? prev.filter((s) => s.id !== seat.id) : [...prev, seat]));
  }

  function handlePickBest() {
    const count = selectedSeats.length || 2;
    const ids = bestSeats(hall, occupiedSeats, count);
    if (!ids) {
      setAiNote(`Nu mai sunt ${count} locuri libere alăturate în această proiecție.`);
      return;
    }
    const price = FORMAT_PRICES[show.format];
    setSelectedSeats(ids.map((seatId) => {
      const [, row, col] = /^R(\d+)L(\d+)$/.exec(seatId).map(Number);
      return { id: seatId, row, col, price };
    }));
    setNotice("");
    setAiNote(`AI-ul a ales ${ids.join(", ")}: pe mijloc, cam la două treimi din sală, unde imaginea și sunetul se văd și se aud cel mai bine.`);
  }

  function dropSeats(seats, message) {
    setSelectedSeats((prev) => prev.filter((s) => !seats.includes(s.id)));
    setRemoteSeats((prev) => mergeSeatLists(prev, seats));
    backToSeats(message);
  }

  async function openPayment() {
    if (isOpening) return;
    setIsOpening(true);
    try {
      const status = serverStatus === "ready" ? "ready" : (await connectServer()).status;
      if (status === "outdated") {
        backToSeats("Rezervările online sunt oprite câteva momente. Încearcă din nou mai târziu.");
        return;
      }
      if (status === "ready") {
        const res = await createHold(slotKey, seatIds);
        if (res.status === "conflict") {
          dropSeats(res.seats, `Locurile ${res.seats.join(", ")} tocmai au fost rezervate de altcineva. Alege alte locuri.`);
          return;
        }
        if (res.status !== "ok") {
          backToSeats(ORDER_MESSAGES[res.status] || "Serverul nu a putut rezerva locurile. Încearcă din nou.");
          return;
        }
        setHold(res);
      }
      setNotice("");
      goTo(3);
    } finally {
      setIsOpening(false);
    }
  }

  function leavePayment(next) {
    dropHold();
    goTo(next);
  }

  const expireHold = useCallback(() => {
    setHold(null);
    setStep(1);
    setNotice(ORDER_MESSAGES.hold_expired);
  }, []);

  async function placeOrder({ email, finalTotal, promo, usesWheel }) {
    if (!hold) return { status: "local" };
    const token = await getToken();
    const payload = {
      slotKey,
      seats: seatIds,
      cart,
      promo,
      wheelId: usesWheel ? wheelReward?.id : undefined,
      email,
      holdId: hold.holdId,
      expectedTotal: finalTotal
    };
    return stripeEnabled
      ? startCheckout({ ...payload, returnUrl: `${window.location.origin}/plata` }, token)
      : createRemoteTicket(payload, token);
  }

  async function handleConfirmPayment(order) {
    const { email, finalTotal, usesWheel, points } = order;
    if (!isShowOpen(showDate, show.time, now)) {
      backToSeats(ORDER_MESSAGES.show_closed);
      return;
    }
    const taken = getOccupiedForSlot(slotKey, hall).filter((seat) => seatIds.includes(seat));
    if (taken.length > 0) {
      dropSeats(taken, `Locurile ${taken.join(", ")} au fost ocupate între timp. Alege alte locuri.`);
      return;
    }

    const remote = await placeOrder(order);
    if (remote.status === "redirect") {
      sessionStorage.setItem("niii7_pending_checkout", JSON.stringify({ slotKey, seatIds, email, usedWheel: usesWheel }));
      window.location.assign(remote.url);
      return;
    }
    if (remote.status === "conflict") {
      dropSeats(remote.seats, `Locurile ${remote.seats.join(", ")} au fost luate între timp. Alege alte locuri.`);
      return;
    }
    if (remote.status === "reward" || remote.status === "price_changed") {
      if (remote.status === "reward") consumeWheel();
      await refreshLoyalty();
      throw new Error(ORDER_MESSAGES[remote.status]);
    }
    if (remote.status !== "created" && remote.status !== "local") {
      backToSeats(ORDER_MESSAGES[remote.status] || "Serverul nu a putut finaliza comanda. Încearcă din nou.");
      return;
    }

    const issued = remote.ticket || {};
    const ticketId = issued.id || createTicketId();
    const date = dateLabel(showDate);
    const seats = seatIds.join(", ");
    const { qrUrl } = buildQrValidationUrl({
      sig: issued.sig,
      ticketId,
      movieTitle: movie.title,
      date,
      time: show.time,
      seats,
      format: issued.sig ? show.format : hallLabel(hall, show.format)
    });

    const ticket = {
      id: ticketId,
      movie: `${movie.title} [${show.format}]`,
      movieTitle: movie.title,
      format: show.format,
      hall: show.hall,
      date,
      time: show.time,
      seats,
      snacksText: issued.snacksText || describeCart(cartLines, member?.tier.freeRefill),
      qrUrl,
      price: issued.price ?? finalTotal,
      points: issued.points ?? (member ? points : 0),
      email,
      createdAt: new Date().toISOString()
    };

    recordBooking(ticket, slotKey, seatIds);
    if (usesWheel) consumeWheel();
    if (remote.status === "created") refreshLoyalty();

    setHold(null);
    setConfirmedTicket({ ...ticket, earnedPoints: ticket.points });
    setSelectedSeats([]);
    setCart([]);
    setNotice("");
    goTo(1);

    sendTicketEmail({
      to_email: email,
      movie: movie.title,
      date,
      time: show.time,
      seats,
      hall: hallLabel(hall, show.format),
      ticket_id: ticketId,
      qr_link: qrUrl
    });
  }

  function selectStep(next) {
    if (next === step) return;
    if (next === 3) openPayment();
    else if (step === 3) leavePayment(next);
    else goTo(next);
  }

  return (
    <section className="booking-wizard" aria-label="Rezervare bilete" ref={wizardRef}>
      <nav className="wizard-steps" aria-label="Pașii rezervării">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            className={`wizard-step ${step === i + 1 ? "active" : ""} ${step > i + 1 ? "done" : ""}`}
            aria-current={step === i + 1 ? "step" : undefined}
            disabled={i > 0 && (selectedSeats.length === 0 || bookingsClosed || isOpening)}
            onClick={() => selectStep(i + 1)}
          >
            <b>{i + 1}</b> {label}
          </button>
        ))}
      </nav>

      {step === 1 && (
        <>
          <div className="booking-options">
            <DatePicker id="booking-date" label="Data" value={showDate} today={now.today} onChange={setShowDate} />
            {openShows.length === 0 ? (
              <p className="empty-note">Nu mai sunt proiecții în ziua aleasă. Alege altă dată.</p>
            ) : (
              <HallPicker
                shows={openShows}
                selected={show}
                onSelect={(s) => setPickedShow({ time: s.time, hall: s.hall })}
                formatPrice={formatPrice}
              />
            )}
          </div>

          {hall && (
            <SeatView
              hall={hall}
              seatId={selectedSeats.at(-1)?.id}
              poster={movie.poster}
              onPickBest={handlePickBest}
              note={aiNote}
            />
          )}

          {hall && (
            <SeatMap
              hall={hall}
              format={show.format}
              occupiedSeats={occupiedSeats}
              selectedSeats={selectedSeats}
              onToggleSeat={handleToggleSeat}
              formatPrice={formatPrice}
            />
          )}
        </>
      )}

      {step === 2 && <SnackBar cart={cart} onChange={setCart} tier={member?.tier} people={selectedSeats.length} format={show?.format} />}

      {step === 3 && (
        <PaymentStep
          details={[
            ["Film", movie.title],
            ["Sala", hallLabel(hall, show.format)],
            ["Data și ora", `${dateLabel(showDate)}, ${show.time}`],
            [seatIds.length === 1 ? "Loc" : `Locuri (${seatIds.length})`, seatIds.join(", ")],
            ...cartLines.map((l) => [`${l.qty}x`, l.name])
          ]}
          ticketsTotal={ticketsTotal}
          snacksTotal={snacksTotal}
          member={member}
          wheelPercent={wheelReward?.percent || 0}
          defaultEmail={member?.email || session?.user?.email || ""}
          onBack={() => leavePayment(2)}
          onConfirmPayment={handleConfirmPayment}
          expiresAt={hold?.expiresAt}
          onExpire={expireHold}
          stripe={stripeEnabled && Boolean(hold)}
          localOnly={!hold}
        />
      )}

      <div className={step < 3 && selectedSeats.length > 0 ? "booking-dock" : undefined}>
        <p role="status" className="seat-notice">
          {bookingsClosed ? "Rezervările online sunt oprite câteva momente. Revino mai târziu." : notice}
        </p>

        {step < 3 && hall && (
          <div className="booking-bar">
            <div className="booking-picks">
              <span className="info-label">
                {selectedSeats.length === 0 ? "Locurile tale" : `Locurile tale (${selectedSeats.length})`}
              </span>
              {selectedSeats.length === 0 ? (
                <p>Alege pe hartă până la {MAX_SEATS_PER_ORDER} locuri.</p>
              ) : (
                <ul>
                  {pickedSeats.map((s) => (
                    <li key={s.id}>
                      {step === 1 ? (
                        <button type="button" aria-label={`Renunță la rândul ${s.row}, locul ${s.col}`} onClick={() => handleToggleSeat(s)}>
                          Rând {s.row}, loc {s.col} <i className="fa-solid fa-xmark" aria-hidden="true" />
                        </button>
                      ) : (
                        <span>Rând {s.row}, loc {s.col}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="info-item">
              <span className="info-label">{step === 1 ? "Total bilete" : "Bilete + snack bar"}</span>
              <span className="info-val">{formatPrice(subtotal)}</span>
            </div>
            {step === 1 ? (
              <button
                type="button"
                className="btn-cinema"
                disabled={selectedSeats.length === 0 || bookingsClosed}
                onClick={() => goTo(2)}
              >
                Continuă spre snack bar <i className="fa-solid fa-chevron-right" aria-hidden="true" />
              </button>
            ) : (
              <div className="booking-bar-actions">
                <button type="button" className="btn-cancel" onClick={() => goTo(1)}>
                  Înapoi la locuri
                </button>
                <button type="button" className="btn-cinema" disabled={isOpening} onClick={openPayment}>
                  {isOpening ? "Se rezervă locurile..." : cart.length === 0 ? "Sari peste snack bar" : "Continuă spre plată"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <TicketSuccessModal ticket={confirmedTicket} onClose={() => setConfirmedTicket(null)} />
    </section>
  );
}
