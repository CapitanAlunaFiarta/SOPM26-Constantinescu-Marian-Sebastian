import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { isServerSig, verifyTicketParams } from "../utils/tickets";
import { BACKEND_URL, validateRemote } from "../services/backend";
import { ticketHall } from "../context/CinemaContext";

const INVALID_MESSAGES = {
  missing: "Acest cod QR nu conține toate datele necesare unui bilet Cinema NIII7.",
  unsigned: "Codul QR nu are semnătura de securitate a biletului.",
  tampered: "Datele din cod nu corespund semnăturii biletului. Codul a fost modificat sau este fals.",
  unknown: "Acest bilet nu figurează în sistemul Cinema NIII7.",
  offline: "Nu m-am putut conecta la server pentru a verifica biletul. Încearcă din nou cu internet."
};

export default function ValidateTicketPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const local = verifyTicketParams(searchParams);
  const sig = searchParams.get("sig") || "";
  const useServer = Boolean(BACKEND_URL) && isServerSig(sig) && local.reason !== "missing";
  const [remote, setRemote] = useState(null);

  useEffect(() => {
    if (!useServer) return undefined;
    let stale = false;
    validateRemote(local.fields.id, sig).then((res) => {
      if (!stale) setRemote(res);
    });
    return () => {
      stale = true;
    };
  }, [useServer, local.fields.id, sig]);

  if (useServer && !remote) {
    return (
      <main className="valid-page-wrap">
        <div className="valid-box">
          <h1>Se verifică biletul...</h1>
        </div>
      </main>
    );
  }

  let result = local;
  let used = false;
  if (useServer) {
    const confirmed = remote.status === "ok" && remote.valid;
    const t = remote.ticket;
    result = {
      valid: confirmed,
      reason: remote.status === "ok" ? remote.reason : remote.status,
      fields: confirmed
        ? { id: t.id, film: t.movieTitle, data: t.date, ora: t.time, locuri: t.seats, format: ticketHall(t) }
        : local.fields
    };
    used = remote.status === "ok" && remote.used === true;
  }
  const { id, film, data, ora, locuri, format } = result.fields;

  return (
    <main className="valid-page-wrap">
      <div className={`valid-box ${!result.valid ? "invalid" : used ? "used" : ""}`}>
        {result.valid ? (
          <>
            <i className={`valid-icon fa-solid ${used ? "fa-circle-exclamation" : "fa-circle-check"}`} aria-hidden="true" />
            <h1>{used ? "BILET DEJA FOLOSIT" : "BILET VALID — ACCES PERMIS"}</h1>
            <div className="valid-details">
              <p>
                BILET: <span className="valid-highlight">{id}</span>
              </p>
              <p>
                FILM: <span className="valid-highlight">{film}</span>
              </p>
              <p>
                FORMAT SALĂ: <span className="valid-highlight">{format || "IMAX"}</span>
              </p>
              <p>
                DATA: <span className="valid-highlight">{data}</span>
              </p>
              <p>
                ORA: <span className="valid-highlight">{ora}</span>
              </p>
              <div className="valid-seats-pill">LOCURI: {locuri}</div>
              {used ? <p>Acest bilet a fost deja scanat la intrare.</p> : null}
            </div>
          </>
        ) : (
          <>
            <i className="valid-icon fa-solid fa-circle-xmark" aria-hidden="true" />
            <h1>BILET INVALID</h1>
            <p className="valid-details">
              {INVALID_MESSAGES[result.reason] ||
                "Acest cod QR nu conține date valide sau nu figurează în sistemul Cinema NIII7."}
            </p>
          </>
        )}

        <button
          type="button"
          className="btn-cancel"
          style={{ marginTop: "24px", width: "100%" }}
          onClick={() => navigate("/")}
        >
          Înapoi la Cinema NIII7
        </button>
      </div>
    </main>
  );
}
