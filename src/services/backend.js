const DEFAULT_URL = "https://pycipndpwwrxkwwiqtix.supabase.co/functions/v1/cinema-api";
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? DEFAULT_URL;

const TIMEOUT_MS = 8000;

async function request(path, { token, ...options } = {}) {
  if (!BACKEND_URL) return { offline: true };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BACKEND_URL + path, {
      ...options,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers }
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { offline: true };
  } finally {
    clearTimeout(timer);
  }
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
  const res = await request("/tickets", { method: "POST", body: JSON.stringify(payload), token });
  if (res.offline) return { status: "offline" };
  if (res.status === 201) return { status: "created", ticket: res.data.ticket };
  return orderProblem(res);
}

export async function fetchConfig() {
  const res = await request("/config");
  return res.ok ? { stripe: false, api: 1, ...res.data, reachable: true } : { stripe: false, reachable: false };
}

export async function fetchProgram() {
  const res = await request("/program");
  return res.ok && Array.isArray(res.data.movies) && res.data.movies.length > 0 ? res.data.movies : null;
}

export async function fetchLoyalty(token) {
  const res = await request("/me/loyalty", { token });
  return res.ok ? res.data : null;
}

export async function saveMemberName(token, name) {
  const res = await request("/me/name", { method: "POST", body: JSON.stringify({ name }), token });
  return Boolean(res.ok);
}

export async function spinWheelRemote(deviceId, token) {
  const res = await request("/wheel/spin", { method: "POST", body: JSON.stringify({ deviceId }), token });
  return res.ok ? { status: "ok", ...res.data } : { status: "error" };
}

export async function createHold(slotKey, seats) {
  const res = await request("/holds", { method: "POST", body: JSON.stringify({ slotKey, seats }) });
  if (res.offline) return { status: "offline" };
  if (res.status === 201) return { status: "ok", holdId: res.data.holdId, expiresAt: Date.parse(res.data.expiresAt) };
  return orderProblem(res);
}

export function releaseHold(holdId) {
  if (holdId) request(`/holds/${encodeURIComponent(holdId)}`, { method: "DELETE" });
}

export async function startCheckout(payload, token) {
  const res = await request("/checkout", { method: "POST", body: JSON.stringify(payload), token });
  if (res.offline) return { status: "offline" };
  if (res.status === 201 && res.data.ticket) return { status: "created", ticket: res.data.ticket };
  if (res.status === 201) return { status: "redirect", url: res.data.url, sessionId: res.data.sessionId };
  return orderProblem(res);
}

export async function confirmCheckout(sessionId) {
  const res = await request("/checkout/confirm", { method: "POST", body: JSON.stringify({ sessionId }) });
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

export async function authRequest(kind, email, password, name) {
  const res = await request(`/auth/${kind}`, { method: "POST", body: JSON.stringify({ email, password, name }) });
  if (res.offline) return { error: "Fără conexiune la server." };
  if (res.ok) return { session: res.data.session };
  return { error: AUTH_ERRORS[res.data.error] || "Serverul nu a răspuns corect." };
}

export async function refreshSession(refreshToken) {
  const res = await request("/auth/refresh", { method: "POST", body: JSON.stringify({ refreshToken }) });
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
  const res = await request(id ? `/admin/movies/${id}` : "/admin/movies", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(movie),
    token
  });
  if (res.ok) return { status: "ok", movie: res.data.movie };
  return { status: "error", error: res.data?.error || (res.offline ? "offline" : "server_error"), details: res.data };
}

export async function validateRemote(id, sig) {
  const res = await request(`/validate?id=${encodeURIComponent(id)}&sig=${encodeURIComponent(sig)}`);
  if (res.offline) return { status: "offline" };
  return res.ok ? { status: "ok", ...res.data } : { status: "error" };
}
