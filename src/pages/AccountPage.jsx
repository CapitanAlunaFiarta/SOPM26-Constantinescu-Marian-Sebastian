import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useCinema } from "../context/CinemaContext";
import { claimAdmin } from "../services/backend";

export default function AccountPage() {
  const navigate = useNavigate();
  const { session, authenticate, logout, syncAccountTickets, getToken, updateSessionUser } = useCinema();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get("nou") ? "register" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const res = await authenticate(mode, email.trim(), password, mode === "register" ? name.trim() : undefined);
      if (res.error) {
        setNote({ ok: false, text: res.error });
        return;
      }
      setPassword("");
      // Contul nou aduce cardul de membru, deci îl arătăm imediat.
      if (mode === "register" || params.has("card")) navigate("/club");
    });
  };

  const sync = () =>
    run(async () => {
      const added = await syncAccountTickets();
      setNote(
        added === null
          ? { ok: false, text: "Nu am putut încărca biletele contului." }
          : { ok: true, text: added > 0 ? `Am adăugat ${added} bilete din cont.` : "Toate biletele contului sunt deja aici." }
      );
    });

  const becomeAdmin = (e) => {
    e.preventDefault();
    run(async () => {
      const res = await claimAdmin(await getToken(), pin.trim());
      if (res.status === "ok") {
        updateSessionUser(res.user);
        setPin("");
        setNote({ ok: true, text: "Acum ești administrator." });
      } else {
        setNote({
          ok: false,
          text: res.status === "bad_pin" ? "PIN greșit." : res.status === "locked" ? "Prea multe încercări. Așteaptă 10 minute." : "Serverul nu a răspuns."
        });
      }
    });
  };

  const noteEl = note && (
    <p role="status" className={`promo-feedback ${note.ok ? "ok" : "err"}`}>
      {note.text}
    </p>
  );

  return (
    <main className="view-page">
      <section className="admin-dashboard" style={{ maxWidth: 520, margin: "0 auto" }}>
        {!session ? (
          <>
            <h2>
              <i className="fa-solid fa-user" aria-hidden="true" /> {mode === "login" ? "INTRĂ ÎN CONT" : "CONT NOU"}
            </h2>
            <p className="empty-note">Contul este gratuit și vine cu un card de membru: ai reducere la snack bar de la prima comandă, iar biletele apar și în aplicația de pe telefon.</p>
            <div style={{ display: "flex", gap: 8, margin: "12px 0" }}>
              <button type="button" className={`format-pill ${mode === "login" ? "active-pill" : ""}`} onClick={() => setMode("login")}>
                Autentificare
              </button>
              <button type="button" className={`format-pill ${mode === "register" ? "active-pill" : ""}`} onClick={() => setMode("register")}>
                Înregistrare
              </button>
            </div>
            <form onSubmit={submit} noValidate>
              {mode === "register" && (
                <div className="input-group">
                  <label htmlFor="acc-name">Nume (apare pe cardul de membru)</label>
                  <input id="acc-name" type="text" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              )}
              <div className="input-group">
                <label htmlFor="acc-email">Email</label>
                <input id="acc-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="input-group">
                <label htmlFor="acc-password">Parolă (minim 6 caractere)</label>
                <input
                  id="acc-password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-cinema" disabled={busy}>
                {busy ? "SE TRIMITE..." : mode === "login" ? "INTRĂ" : "CREEAZĂ CONTUL"}
              </button>
            </form>
            {noteEl}
          </>
        ) : (
          <>
            <h2>
              <i className="fa-solid fa-user-check" aria-hidden="true" /> CONTUL TĂU
            </h2>
            <p>
              <strong>{session.user.email}</strong> {session.user.isAdmin && <span className="format-pill vip-pill">ADMINISTRATOR</span>}
            </p>
            <div className="admin-actions">
              <button type="button" className="btn-cinema" onClick={() => navigate("/club")}>
                Cardul meu de membru
              </button>
              <button type="button" className="btn-cancel" onClick={sync} disabled={busy}>
                Sincronizează biletele
              </button>
              {session.user.isAdmin && (
                <button type="button" className="btn-cinema" onClick={() => navigate("/admin")}>
                  Panou administrator
                </button>
              )}
              <button type="button" className="btn-danger" onClick={logout}>
                Deconectare
              </button>
            </div>
            {noteEl}
            {!session.user.isAdmin && (
              <form onSubmit={becomeAdmin} style={{ marginTop: 24 }}>
                <div className="input-group">
                  <label htmlFor="acc-pin">PIN personal cinema (pentru acces de administrator)</label>
                  <input id="acc-pin" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} />
                </div>
                <button type="submit" className="btn-cancel" disabled={busy || !pin.trim()}>
                  Devino administrator
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </main>
  );
}
