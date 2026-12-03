import { checkinRemote, validateRemote } from "./backend";
import { isServerSig, parseTicketQr, verifyTicketQr } from "./tickets";

const LEGACY_REASONS = {
  ok: "Bilet vechi, verificat doar local.",
  missing: "Codul nu conține toate datele unui bilet.",
  unsigned: "Codul nu are semnătură.",
  tampered: "Datele nu corespund semnăturii: biletul a fost modificat.",
  foreign: "Acesta nu este un cod de bilet Cinema NIII7."
};

const INVALID_REASONS = {
  unknown: "Biletul nu există în sistem.",
  tampered: "Datele nu corespund semnăturii: biletul a fost modificat.",
  missing: "Codul nu conține toate datele unui bilet."
};

function fieldsFromTicket(t) {
  return { film: t.movieTitle, format: t.format, data: t.date, ora: t.time, locuri: t.seats, id: t.id };
}

function formatTime(iso) {
  return iso ? new Date(iso).toLocaleString("ro-RO") : "";
}

export async function evaluateScan(data, { staffPin }) {
  const parsed = parseTicketQr(data);
  if (!parsed) return { verdict: "invalid", detail: LEGACY_REASONS.foreign };
  if (!isServerSig(parsed.sig)) {
    const local = verifyTicketQr(data);
    return {
      verdict: local.valid ? "valid" : "invalid",
      detail: LEGACY_REASONS[local.reason],
      fields: local.fields
    };
  }

  if (staffPin) {
    const res = await checkinRemote(parsed.id, parsed.sig, staffPin);
    if (res.status === "offline") return { verdict: "offline" };
    if (res.status === "bad_pin") return { verdict: "error", detail: "PIN personal greșit." };
    if (res.status === "locked") return { verdict: "error", detail: "Prea multe încercări greșite. Încearcă peste 10 minute." };
    if (res.status === "error") return { verdict: "error", detail: "Serverul nu a răspuns corect." };
    if (res.result === "invalid") {
      return { verdict: "invalid", detail: INVALID_REASONS[res.reason] || "Bilet invalid." };
    }
    const base = { fields: fieldsFromTicket(res.ticket), ticket: res.ticket, sig: parsed.sig };
    return res.result === "ok"
      ? { ...base, verdict: "entered", detail: "Biletul a fost marcat ca folosit." }
      : { ...base, verdict: "used", detail: `Folosit deja la ${formatTime(res.usedAt)}.` };
  }

  const res = await validateRemote(parsed.id, parsed.sig);
  if (res.status === "offline") return { verdict: "offline" };
  if (res.status === "error") return { verdict: "error", detail: "Serverul nu a răspuns corect." };
  if (!res.valid) return { verdict: "invalid", detail: INVALID_REASONS[res.reason] || "Bilet invalid." };
  const base = { fields: fieldsFromTicket(res.ticket), ticket: res.ticket, sig: parsed.sig };
  return res.used
    ? { ...base, verdict: "used", detail: `Folosit deja la ${formatTime(res.ticket.usedAt)}.` }
    : { ...base, verdict: "valid", detail: "Biletul este autentic și nefolosit." };
}
