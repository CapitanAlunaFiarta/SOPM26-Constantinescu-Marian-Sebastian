import { buildTicketQrValue } from "./tickets";

export const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL ?? "https://pycipndpwwrxkwwiqtix.supabase.co/functions/v1/cinema-api";

const TIMEOUT_MS = 8000;

async function request(path, { method = "GET", body, headers } = {}) {
  if (!BACKEND_URL) return { offline: true };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BACKEND_URL + path, {
      method,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { offline: true };
  } finally {
    clearTimeout(timer);
  }
}

export function serverTicketToLocal(ticket, sig, extra = {}) {
  const fields = {
    id: ticket.id,
    film: ticket.movieTitle,
    data: ticket.date,
    ora: ticket.time,
    locuri: ticket.seats,
    format: ticket.format
  };
  return {
    id: ticket.id,
    movieTitle: ticket.movieTitle,
    format: ticket.format,
    date: ticket.date,
    time: ticket.time,
    seats: ticket.seats,
    snacksText: ticket.snacksText || "Fără snacks-uri",
    price: ticket.price,
    email: "",
    createdAt: ticket.createdAt,
    qrValue: buildTicketQrValue(fields, sig),
    reminder: null,
    synced: true,
    ...extra
  };
}

export async function fetchSlotSeats(slotKey) {
  const res = await request(`/slot?key=${encodeURIComponent(slotKey)}`);
  return res.ok && Array.isArray(res.data.seats) ? res.data.seats : [];
}

export async function createRemoteTicket(payload) {
  const res = await request("/tickets", { method: "POST", body: payload });
  if (res.offline) return { status: "offline" };
  if (res.status === 201) return { status: "created", ticket: res.data.ticket };
  if (res.status === 409) return { status: "conflict", seats: res.data.seats || [] };
  return { status: "error" };
}

export async function fetchRemoteTicket(id) {
  const res = await request(`/tickets/${encodeURIComponent(id)}`);
  if (res.offline) return { status: "offline" };
  if (res.status === 404) return { status: "unknown" };
  return res.ok ? { status: "ok", ticket: res.data.ticket } : { status: "error" };
}

export async function validateRemote(id, sig) {
  const res = await request(`/validate?id=${encodeURIComponent(id)}&sig=${encodeURIComponent(sig)}`);
  if (res.offline) return { status: "offline" };
  return res.ok ? { status: "ok", ...res.data } : { status: "error" };
}

export async function checkinRemote(id, sig, pin) {
  const res = await request("/checkin", {
    method: "POST",
    body: { id, sig },
    headers: { "x-staff-pin": pin }
  });
  if (res.offline) return { status: "offline" };
  if (res.status === 401) return { status: "bad_pin" };
  if (res.status === 429) return { status: "locked" };
  return res.ok ? { status: "ok", ...res.data } : { status: "error" };
}
