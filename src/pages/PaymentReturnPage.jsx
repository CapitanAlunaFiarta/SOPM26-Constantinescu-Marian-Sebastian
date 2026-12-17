import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useCinema, serverTicketToWeb } from "../context/CinemaContext";
import { confirmCheckout } from "../services/backend";
import TicketSuccessModal from "../components/TicketSuccessModal";

const MESSAGES = {
  canceled: "Plata a fost anulată. Locurile au fost eliberate în câteva minute.",
  unpaid: "Plata nu a fost finalizată.",
  conflict: "Locurile au fost luate între timp. Plata ți-a fost returnată automat.",
  error: "Nu am putut confirma plata. Dacă ai plătit, biletul apare în contul tău."
};

export default function PaymentReturnPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { recordBooking, consumeWheel, refreshLoyalty } = useCinema();
  const [state, setState] = useState("loading");
  const [ticket, setTicket] = useState(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const sessionId = params.get("session_id");
    if (!sessionId || params.get("status") === "canceled") {
      setState("canceled");
      return;
    }
    confirmCheckout(sessionId).then((res) => {
      if (res.status !== "created") {
        setState(MESSAGES[res.status] ? res.status : "error");
        return;
      }
      let pending = {};
      try {
        pending = JSON.parse(sessionStorage.getItem("niii7_pending_checkout") || "{}");
      } catch {}
      sessionStorage.removeItem("niii7_pending_checkout");
      const t = serverTicketToWeb(res.ticket, { email: pending.email || "" });
      recordBooking(t, pending.slotKey || "", pending.seatIds || []);
      if (pending.usedWheel) consumeWheel();
      refreshLoyalty();
      setTicket(t);
      setState("done");
    });
  }, [params, recordBooking, consumeWheel, refreshLoyalty]);

  return (
    <main className="view-page">
      <section className="admin-dashboard" style={{ maxWidth: 520, margin: "0 auto", textAlign: "center" }}>
        <h2>
          <i className="fa-brands fa-stripe" aria-hidden="true" /> PLATĂ
        </h2>
        <p role="status">{state === "loading" ? "Se confirmă plata..." : state === "done" ? "Plata a fost confirmată!" : MESSAGES[state]}</p>
        <button type="button" className="btn-cinema" onClick={() => navigate(state === "done" ? "/biletele-mele" : "/")}>
          {state === "done" ? "Vezi biletele mele" : "Înapoi la program"}
        </button>
      </section>
      <TicketSuccessModal ticket={ticket} onClose={() => setTicket(null)} />
    </main>
  );
}
