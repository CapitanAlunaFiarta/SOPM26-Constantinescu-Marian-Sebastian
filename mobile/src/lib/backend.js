import { buildTicketQrValue } from "./tickets";

export const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL ?? "https://pycipndpwwrxkwwiqtix.supabase.co/functions/v1/cinema-api";

const TIMEOUT_MS = 8000;

async function request(path, { method = "GET", body, headers, token } = {}) {
  if (!BACKEND_URL) return { offline: true };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BACKEND_URL + path, {
      method,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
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
    hall: ticket.hall ?? null,
    date: ticket.date,
    time: ticket.time,
    seats: ticket.seats,
    snacksText: ticket.snacksText || "Fără snacks-uri",
    price: ticket.price,
    points: ticket.points ?? 0,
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

const ORDER_PROBLEMS = {
  reward_unavailable: "reward",
  price_changed: "price_changed",
  show_closed: "show_closed",
  hold_expired: "hold_expired"
};

function orderProblem(res) {
  const known = ORDER_PROBLEMS[res.data?.error];
  if (known) return { status: known };
  if (res.status === 409) return { status: "conflict", seats: res.data.seats || [] };
  if (res.status === 402) return { status: "payment_required" };
  return { status: "error" };
}

export async function createRemoteTicket(payload, token) {
  const res = await request("/tickets", { method: "POST", body: payload, token });
  if (res.offline) return { status: "offline" };
  if (res.status === 201) return { status: "created", ticket: res.data.ticket };
  return orderProblem(res);
}

export async function fetchConfig() {
  const res = await request("/config");
  return res.ok ? res.data : { stripe: false };
}

export async function fetchProgram() {
  const res = await request("/program");
  return res.ok && Array.isArray(res.data.movies) && res.data.movies.length > 0 ? res.data.movies : null;
}

export async function fetchLoyalty(token) {
  const res = await request("/me/loyalty", { token });
  return res.ok ? res.data : null;
}

export async function spinWheelRemote(deviceId, token) {
  const res = await request("/wheel/spin", { method: "POST", body: { deviceId }, token });
  if (res.offline) return { status: "offline" };
  return res.ok ? { status: "ok", ...res.data } : { status: "error" };
}

export async function createHold(slotKey, seats) {
  const res = await request("/holds", { method: "POST", body: { slotKey, seats } });
  if (res.offline) return { status: "offline" };
  if (res.status === 201) return { status: "ok", holdId: res.data.holdId, expiresAt: Date.parse(res.data.expiresAt) };
  return orderProblem(res);
}

export function releaseHold(holdId) {
  if (holdId) request(`/holds/${encodeURIComponent(holdId)}`, { method: "DELETE" });
}

export async function startCheckout(payload, token) {
  const res = await request("/checkout", { method: "POST", body: payload, token });
  if (res.offline) return { status: "offline" };
  if (res.status === 201 && res.data.ticket) return { status: "created", ticket: res.data.ticket };
  if (res.status === 201) return { status: "redirect", url: res.data.url, sessionId: res.data.sessionId };
  return orderProblem(res);
}

export async function confirmCheckout(sessionId) {
  const res = await request("/checkout/confirm", { method: "POST", body: { sessionId } });
  if (res.offline) return { status: "offline" };
  if (res.ok) return { status: "created", ticket: res.data.ticket };
  if (res.status === 402) return { status: "unpaid" };
  if (res.status === 409) return { status: "conflict", seats: res.data.seats || [], refunded: res.data.refunded };
  return { status: "error" };
}

const AUTH_ERRORS = {
  bad_credentials: "Email sau parolă greșită.",
  email_taken: "Există deja un cont cu acest email.",
  invalid_email: "Email invalid.",
  weak_password: "Parola trebuie să aibă cel puțin 6 caractere."
};

export async function authRequest(kind, email, password) {
  const res = await request(`/auth/${kind}`, { method: "POST", body: { email, password } });
  if (res.offline) return { error: "Fără conexiune la internet." };
  if (res.ok) return { session: res.data.session };
  return { error: AUTH_ERRORS[res.data.error] || "Serverul nu a răspuns corect." };
}

export async function refreshSession(refreshToken) {
  const res = await request("/auth/refresh", { method: "POST", body: { refreshToken } });
  if (res.offline) return { status: "offline" };
  return res.ok ? { status: "ok", session: res.data.session } : { status: "expired" };
}

export async function fetchMyTickets(token) {
  const res = await request("/me/tickets", { token });
  return res.ok ? res.data.tickets : null;
}

export async function claimAdmin(token, pin) {
  const res = await request("/admin/claim", { method: "POST", token, headers: { "x-staff-pin": pin } });
  if (res.ok) return { status: "ok", user: res.data.user };
  if (res.status === 401) return { status: "bad_pin" };
  if (res.status === 429) return { status: "locked" };
  return { status: res.offline ? "offline" : "error" };
}

export async function fetchAdminData(token) {
  const [stats, movies] = await Promise.all([
    request("/admin/stats", { token }),
    request("/admin/movies", { token })
  ]);
  if (!stats.ok || !movies.ok) return null;
  return { stats: stats.data, movies: movies.data.movies };
}

export async function saveMovie(token, movie, id) {
  const res = await request(id ? `/admin/movies/${id}` : "/admin/movies", { method: id ? "PUT" : "POST", body: movie, token });
  if (res.ok) return { status: "ok", movie: res.data.movie };
  return { status: "error", error: res.data?.error || (res.offline ? "offline" : "server_error"), details: res.data };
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
