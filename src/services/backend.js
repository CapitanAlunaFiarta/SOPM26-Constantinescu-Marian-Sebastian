const DEFAULT_URL = "https://pycipndpwwrxkwwiqtix.supabase.co/functions/v1/cinema-api";
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? DEFAULT_URL;

const TIMEOUT_MS = 8000;

async function request(path, options = {}) {
  if (!BACKEND_URL) return { offline: true };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BACKEND_URL + path, {
      ...options,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...options.headers }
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

export async function createRemoteTicket(payload) {
  const res = await request("/tickets", { method: "POST", body: JSON.stringify(payload) });
  if (res.offline) return { status: "offline" };
  if (res.status === 201) return { status: "created", ticket: res.data.ticket };
  if (res.status === 409) return { status: "conflict", seats: res.data.seats || [] };
  return { status: "error" };
}

export async function validateRemote(id, sig) {
  const res = await request(`/validate?id=${encodeURIComponent(id)}&sig=${encodeURIComponent(sig)}`);
  if (res.offline) return { status: "offline" };
  return res.ok ? { status: "ok", ...res.data } : { status: "error" };
}
