import postgres from "npm:postgres@3.4.5";
import {
  AGE_RATINGS, API_VERSION, FORMAT_PRICES, HALLS, MAX_SEATS_PER_ORDER, MAX_SNACK_QTY, WHEEL_PERCENTS,
  cartTotal, cinemaNow, computeDiscount, dateLabel, describeCart, isKnownPromo, isSeatInHall, isShowOpen,
  parseShowKey, pointsFor, priceOrder, resolveCart, scheduleConflicts, showFormat, tierFor, youtubeId
} from "./catalog.js";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 3, prepare: false });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SELF_URL = `${SUPABASE_URL}/functions/v1/cinema-api`;
const stripeKey = () => Deno.env.get("STRIPE_SECRET_KEY") || "";
const youtubeKey = () => Deno.env.get("YOUTUBE_API_KEY") || "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-staff-pin, authorization",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS"
};
const ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
// Harta veche de 7 x 12 locuri, folosită încă de aplicația de telefon. Sălile noi sunt în catalog.js.
const SEAT_RE = /^R([1-7])L([1-9]|1[0-2])$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const RETURN_URL_RE = /^(https?|exps?|niii7):\/\/\S{1,400}$/;
const FORMATS = ["IMAX", "4DX", "VIP"];
const MAX_NAME = 60;
const DEVICE_RE = /^[0-9a-f]{24}$/;
const PIN_WINDOW_MIN = 10;
const PIN_MAX_FAILURES = 5;
const HOLD_MINUTES = 5;
const CHECKOUT_HOLD_MINUTES = 30;

const SNACK_PRICES: Record<string, number> = { popcorn: 25, nachos: 22, soda: 12 };
const SNACK_LABELS: Record<string, string> = { popcorn: "Popcorn", nachos: "Nachos", soda: "Suc" };
const FORMAT_SURCHARGE: Record<string, number> = { IMAX: 0, "4DX": 10, VIP: 15 };

class HttpError extends Error {
  constructor(public status: number, public body: Record<string, unknown>) {
    super(String(body.error));
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" }
  });
}

async function configValue(key: string): Promise<string> {
  const rows = await sql`select value from cinema.config where key = ${key}`;
  if (rows.length === 0) throw new Error(`missing config ${key}`);
  return rows[0].value as string;
}

const hex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function sign(t: { id: string; film: string; data: string; ora: string; locuri: string; format: string }) {
  const secret = await configValue("ticket_secret");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const payload = [t.id, t.film, t.data, t.ora, t.locuri, t.format].join("|");
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return hex(mac).slice(0, 24);
}

function randomId(prefix: string, length: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let suffix = "";
  for (const b of bytes) suffix += ID_ALPHABET[b % ID_ALPHABET.length];
  return `${prefix}${suffix}`;
}

function publicTicket(row: Record<string, unknown>) {
  return {
    id: row.id,
    movieTitle: row.movie_title,
    format: row.format,
    date: row.show_date,
    time: row.show_time,
    seats: (row.seats as string[]).join(", "),
    snacksText: row.snacks_text,
    price: Number(row.price),
    hall: row.hall ?? null,
    points: Number(row.points ?? 0),
    createdAt: row.created_at,
    usedAt: row.used_at
  };
}

function signFields(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    film: row.movie_title as string,
    data: row.show_date as string,
    ora: row.show_time as string,
    locuri: (row.seats as string[]).join(", "),
    format: row.format as string
  };
}

async function signedTicket(row: Record<string, unknown>) {
  return { ...publicTicket(row), sig: await sign(signFields(row)) };
}

async function readBody(req: Request) {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

const text = (v: unknown, max: number) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max ? v.trim() : null;

function validSeats(seats: unknown, exists = (s: string) => SEAT_RE.test(s)): string[] | null {
  if (!Array.isArray(seats) || seats.length < 1 || seats.length > MAX_SEATS_PER_ORDER) return null;
  if (new Set(seats).size !== seats.length) return null;
  return seats.every((s) => typeof s === "string" && exists(s)) ? (seats as string[]) : null;
}

function seatPrice(seat: string, format: string) {
  const row = Number(SEAT_RE.exec(seat)![1]);
  const base = row <= 2 ? 30 : row <= 5 ? 45 : 60;
  return base + FORMAT_SURCHARGE[format];
}

function computeOrderPrice(seats: string[], format: string, snacks: Record<string, number>, promo: string) {
  const ticketsTotal = seats.reduce((sum, s) => sum + seatPrice(s, format), 0);
  const snacksTotal = Object.keys(SNACK_PRICES).reduce((sum, k) => sum + snacks[k] * SNACK_PRICES[k], 0);
  const discount = computeDiscount(promo, ticketsTotal, snacksTotal);
  return Math.max(0, Number((ticketsTotal + snacksTotal - discount).toFixed(2)));
}

function describeSnacks(snacks: Record<string, number>) {
  const items = Object.keys(SNACK_PRICES).filter((k) => snacks[k] > 0).map((k) => `${snacks[k]}x ${SNACK_LABELS[k]}`);
  return items.length > 0 ? `Snacks: ${items.join(", ")}` : "Fără snacks-uri";
}

type Order = {
  movieTitle: string; format: string; date: string; time: string; slotKey: string;
  email: string; seats: string[]; snacksText: string; price: number;
  hall?: number; wheelId?: string;
};

type Showtime = { time: string; hall: number; format?: string };

/** Proiecția din cheia nouă (film, sală, zi, oră), verificată în program. null = cheie veche. */
async function loadShow(slotKey: unknown) {
  const key = parseShowKey(slotKey);
  if (!key) return null;
  const rows = await sql`select title, showtimes from cinema.movies where id = ${key.movieId} and active`;
  const show = ((rows[0]?.showtimes ?? []) as Showtime[]).find((s) => s.time === key.time && s.hall === key.hallId);
  if (!show || !isShowOpen(key.isoDate, key.time, cinemaNow())) throw new HttpError(409, { error: "show_closed" });
  return { ...key, title: rows[0].title as string, hall: HALLS[key.hallId], format: showFormat(HALLS[key.hallId], show.format) };
}

async function loyaltyPoints(userId: string) {
  const rows = await sql`select ((select coalesce(sum(points), 0) from cinema.tickets where user_id = ${userId})
    + (select coalesce(sum(points), 0) from cinema.loyalty_bonus where user_id = ${userId}))::int as points`;
  return rows[0].points as number;
}

async function parseAnyOrder(body: Record<string, unknown>, user: User | null): Promise<Order> {
  const show = await loadShow(body.slotKey);
  if (!show) return parseOrder(body);

  const email = text(body.email, 200);
  if (!email || !EMAIL_RE.test(email)) throw new HttpError(400, { error: "invalid_fields" });
  const seats = validSeats(body.seats, (s) => isSeatInHall(s, show.hall));
  if (!seats) throw new HttpError(400, { error: "invalid_seats" });
  const cart = resolveCart(body.cart ?? []);
  if (!cart) throw new HttpError(400, { error: "invalid_snacks" });

  const promo = typeof body.promo === "string" ? body.promo.trim().toUpperCase() : "";
  const tier = user ? tierFor(await loyaltyPoints(user.id)) : null;
  const wheelId = typeof body.wheelId === "string" && body.wheelId && !isKnownPromo(promo) ? body.wheelId : "";
  let wheelPercent = 0;
  if (wheelId) {
    const spins = await sql`select percent from cinema.wheel_spins
      where id = ${wheelId} and day = ${cinemaNow().today} and used_at is null`;
    if (spins.length === 0) throw new HttpError(409, { error: "reward_unavailable" });
    wheelPercent = spins[0].percent;
  }

  const price = priceOrder({
    ticketsTotal: seats.length * FORMAT_PRICES[show.format],
    snacksTotal: cartTotal(cart),
    tier,
    wheelPercent,
    promo
  });
  // Clientul plătește exact suma pe care a văzut-o; altfel îi arătăm noul total.
  if (typeof body.expectedTotal === "number" && Math.abs(body.expectedTotal - price.total) > 0.009) {
    throw new HttpError(409, { error: "price_changed", total: price.total });
  }
  return {
    movieTitle: show.title,
    format: show.format,
    hall: show.hall.id,
    date: dateLabel(show.isoDate),
    time: show.time,
    slotKey: body.slotKey as string,
    email,
    seats,
    snacksText: describeCart(cart, tier?.freeRefill ?? false),
    price: price.total,
    wheelId
  };
}

/** Ține reducerea de la roată pentru rezervarea curentă. O rezervare expirată sau anulată o eliberează. */
async function claimWheel(tx: typeof sql, wheelId: string, holdId: string) {
  const rows = await tx`update cinema.wheel_spins w set hold_id = ${holdId}
    where id = ${wheelId} and used_at is null and (hold_id = '' or hold_id = ${holdId}
      or not exists (select 1 from cinema.holds h where h.id = w.hold_id and h.expires_at > now()))
    returning id`;
  if (rows.length === 0) throw new HttpError(409, { error: "reward_unavailable" });
}

function parseOrder(body: Record<string, unknown>): Order {
  const movieTitle = text(body.movieTitle, 120);
  const date = text(body.date, 60);
  const slotKey = text(body.slotKey, 200);
  const email = text(body.email, 200);
  const time = typeof body.time === "string" && TIME_RE.test(body.time) ? body.time : null;
  const format = FORMATS.includes(body.format as string) ? (body.format as string) : null;
  if (!movieTitle || !date || !slotKey || !time || !format || !email || !EMAIL_RE.test(email)) {
    throw new HttpError(400, { error: "invalid_fields" });
  }
  const seats = validSeats(body.seats);
  if (!seats) throw new HttpError(400, { error: "invalid_seats" });

  const rawSnacks = (body.snacks && typeof body.snacks === "object" ? body.snacks : {}) as Record<string, unknown>;
  const snacks: Record<string, number> = {};
  for (const k of Object.keys(SNACK_PRICES)) {
    const n = rawSnacks[k] === undefined ? 0 : Number(rawSnacks[k]);
    if (!Number.isInteger(n) || n < 0 || n > MAX_SNACK_QTY) throw new HttpError(400, { error: "invalid_snacks" });
    snacks[k] = n;
  }
  const promo = typeof body.promo === "string" ? body.promo.trim().toUpperCase() : "";
  return {
    movieTitle, format, date, time, slotKey, email, seats,
    snacksText: describeSnacks(snacks),
    price: computeOrderPrice(seats, format, snacks, promo)
  };
}

async function bookTicket(order: Order, opts: { holdId?: string; userId?: string | null; stripeSession?: string }) {
  const id = randomId("NIII7-", 10);
  const holdId = opts.holdId || "";
  try {
    await sql.begin(async (tx) => {
      await tx`delete from cinema.holds where expires_at < now()`;
      const heldByOthers = await tx`select seat from cinema.held_seats
        where slot_key = ${order.slotKey} and seat = any(${order.seats}) and hold_id <> ${holdId}`;
      if (heldByOthers.length > 0) throw new HttpError(409, { error: "seats_taken", seats: heldByOthers.map((r) => r.seat) });
      if (order.wheelId) {
        // La plata cu cardul reducerea a fost deja ținută la /checkout, iar suma este deja încasată.
        if (!opts.stripeSession) await claimWheel(tx as unknown as typeof sql, order.wheelId, holdId);
        await tx`update cinema.wheel_spins set used_at = now() where id = ${order.wheelId}`;
      }
      const points = opts.userId ? pointsFor(order.price) : 0;
      await tx`insert into cinema.tickets (id, movie_title, format, hall, show_date, show_time, seats, snacks_text, price, points, email, slot_key, user_id, stripe_session)
        values (${id}, ${order.movieTitle}, ${order.format}, ${order.hall ?? null}, ${order.date}, ${order.time}, ${order.seats}, ${order.snacksText},
          ${order.price}, ${points}, ${order.email}, ${order.slotKey}, ${opts.userId ?? null}, ${opts.stripeSession ?? null})`;
      for (const seat of order.seats) {
        await tx`insert into cinema.booked_seats (slot_key, seat, ticket_id) values (${order.slotKey}, ${seat}, ${id})`;
      }
      if (holdId) await tx`delete from cinema.holds where id = ${holdId}`;
    });
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      if (opts.stripeSession) {
        const existing = await sql`select * from cinema.tickets where stripe_session = ${opts.stripeSession}`;
        if (existing.length > 0) return existing[0];
      }
      const taken = await sql`select seat from cinema.booked_seats where slot_key = ${order.slotKey} and seat = any(${order.seats})`;
      throw new HttpError(409, { error: "seats_taken", seats: taken.map((r) => r.seat) });
    }
    throw err;
  }
  const rows = await sql`select * from cinema.tickets where id = ${id}`;
  return rows[0];
}

async function gotrue(path: string, init: { method?: string; body?: unknown; token?: string; admin?: boolean } = {}) {
  const key = init.admin ? SERVICE_KEY : ANON_KEY;
  const res = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    method: init.method || "GET",
    headers: {
      apikey: key,
      Authorization: `Bearer ${init.token || key}`,
      "Content-Type": "application/json"
    },
    body: init.body ? JSON.stringify(init.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

type User = { id: string; email: string; name: string; isAdmin: boolean };

function toUser(u: Record<string, any>): User {
  return { id: u.id, email: u.email, name: String(u.user_metadata?.name ?? ""), isAdmin: u.app_metadata?.role === "admin" };
}

async function currentUser(req: Request): Promise<User | null> {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const res = await gotrue("/user", { token: auth.slice(7) });
  return res.ok && res.data?.id ? toUser(res.data) : null;
}

async function requireUser(req: Request) {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, { error: "not_logged_in" });
  return user;
}

async function requireAdmin(req: Request) {
  const user = await requireUser(req);
  if (!user.isAdmin) throw new HttpError(403, { error: "not_admin" });
  return user;
}

function sessionFrom(data: Record<string, any>) {
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + Number(data.expires_in) * 1000,
    user: toUser(data.user)
  };
}

async function login(email: string, password: string) {
  const res = await gotrue("/token?grant_type=password", { method: "POST", body: { email, password } });
  if (!res.ok) throw new HttpError(401, { error: "bad_credentials" });
  return json({ session: sessionFrom(res.data) });
}

function credentials(body: Record<string, unknown> | null) {
  const email = body && text(body.email, 200);
  const password = body && typeof body.password === "string" ? body.password : "";
  if (!email || !EMAIL_RE.test(email)) throw new HttpError(400, { error: "invalid_email" });
  if (password.length < 6 || password.length > 72) throw new HttpError(400, { error: "weak_password" });
  return { email: email.toLowerCase(), password };
}

async function register(req: Request) {
  const body = await readBody(req);
  const { email, password } = credentials(body);
  const name = text(body?.name, MAX_NAME);
  const res = await gotrue("/admin/users", {
    method: "POST",
    admin: true,
    body: { email, password, email_confirm: true, ...(name ? { user_metadata: { name } } : {}) }
  });
  if (res.status === 422 || res.data?.error_code === "email_exists") throw new HttpError(409, { error: "email_taken" });
  if (!res.ok) throw new Error(`register failed ${res.status} ${JSON.stringify(res.data)}`);
  return login(email, password);
}

async function refresh(req: Request) {
  const body = await readBody(req);
  const token = body && typeof body.refreshToken === "string" ? body.refreshToken : "";
  if (!token) throw new HttpError(400, { error: "invalid_body" });
  const res = await gotrue("/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: token } });
  if (!res.ok) throw new HttpError(401, { error: "session_expired" });
  return json({ session: sessionFrom(res.data) });
}

async function checkStaffPin(req: Request) {
  const pin = req.headers.get("x-staff-pin") || "";
  const failures = await sql`select count(*)::int as n from cinema.pin_failures where at > now() - make_interval(mins => ${PIN_WINDOW_MIN})`;
  if (failures[0].n >= PIN_MAX_FAILURES) throw new HttpError(429, { error: "too_many_attempts" });
  const expectedHash = await configValue("staff_pin_hash");
  const digest = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin)));
  if (digest !== expectedHash) {
    await sql`insert into cinema.pin_failures default values`;
    throw new HttpError(401, { error: "bad_pin" });
  }
}

async function claimAdmin(req: Request) {
  const user = await requireUser(req);
  await checkStaffPin(req);
  const res = await gotrue(`/admin/users/${user.id}`, { method: "PUT", admin: true, body: { app_metadata: { role: "admin" } } });
  if (!res.ok) throw new Error(`claim failed ${res.status}`);
  return json({ user: toUser(res.data) });
}

async function myLoyalty(req: Request) {
  const user = await requireUser(req);
  return json({ name: user.name, points: await loyaltyPoints(user.id) });
}

async function saveName(req: Request) {
  const user = await requireUser(req);
  const name = text((await readBody(req))?.name, MAX_NAME);
  if (!name) throw new HttpError(400, { error: "invalid_name" });
  const res = await gotrue(`/admin/users/${user.id}`, { method: "PUT", admin: true, body: { user_metadata: { name } } });
  if (!res.ok) throw new Error(`save name failed ${res.status}`);
  return json({ user: toUser(res.data) });
}

/** O învârtire pe zi, pentru fiecare cont și fiecare dispozitiv. Serverul alege premiul. */
async function spinWheel(req: Request) {
  const body = await readBody(req);
  const deviceId = body && typeof body.deviceId === "string" && DEVICE_RE.test(body.deviceId) ? body.deviceId : "";
  if (!deviceId) throw new HttpError(400, { error: "invalid_device" });
  const user = await currentUser(req);
  const userId = user?.id ?? null;
  const day = cinemaNow().today;
  const result = (row: Record<string, unknown>, already: boolean) =>
    json({ id: row.id, day, percent: row.percent, used: row.used_at !== null, already });
  const existing = () => sql`select * from cinema.wheel_spins
    where day = ${day} and (device_id = ${deviceId} or user_id = ${userId}::uuid)
    order by used_at nulls last limit 1`;

  const before = await existing();
  if (before.length > 0) return result(before[0], true);
  const percent = WHEEL_PERCENTS[crypto.getRandomValues(new Uint32Array(1))[0] % WHEEL_PERCENTS.length];
  const created = await sql`insert into cinema.wheel_spins (id, day, device_id, user_id, percent)
    values (${randomId("W-", 16)}, ${day}, ${deviceId}, ${userId}, ${percent}) on conflict do nothing returning *`;
  return created.length > 0 ? result(created[0], false) : result((await existing())[0], true);
}

async function createTicket(req: Request) {
  const body = await readBody(req);
  if (!body) throw new HttpError(400, { error: "invalid_body" });
  const user = await currentUser(req);
  const order = await parseAnyOrder(body, user);
  if (stripeKey() && order.price > 0) throw new HttpError(402, { error: "payment_required" });
  const row = await bookTicket(order, { holdId: typeof body.holdId === "string" ? body.holdId : "", userId: user?.id });
  return json({ ticket: await signedTicket(row) }, 201);
}

async function createHold(req: Request) {
  const body = await readBody(req);
  const slotKey = body && text(body.slotKey, 200);
  const show = slotKey ? await loadShow(slotKey) : null;
  const seats = body && (show ? validSeats(body.seats, (s) => isSeatInHall(s, show.hall)) : validSeats(body.seats));
  if (!slotKey || !seats) throw new HttpError(400, { error: "invalid_fields" });
  const replace = typeof body.replace === "string" ? body.replace : "";
  const id = randomId("H-", 16);
  let expiresAt = "";
  try {
    await sql.begin(async (tx) => {
      await tx`delete from cinema.holds where expires_at < now() or id = ${replace}`;
      const booked = await tx`select seat from cinema.booked_seats where slot_key = ${slotKey} and seat = any(${seats})`;
      if (booked.length > 0) throw new HttpError(409, { error: "seats_taken", seats: booked.map((r) => r.seat) });
      const rows = await tx`insert into cinema.holds (id, slot_key, expires_at)
        values (${id}, ${slotKey}, now() + make_interval(mins => ${HOLD_MINUTES})) returning expires_at`;
      expiresAt = new Date(rows[0].expires_at).toISOString();
      for (const seat of seats) {
        await tx`insert into cinema.held_seats (slot_key, seat, hold_id, expires_at) values (${slotKey}, ${seat}, ${id}, ${rows[0].expires_at})`;
      }
    });
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      const held = await sql`select seat from cinema.held_seats where slot_key = ${slotKey} and seat = any(${seats}) and expires_at > now()`;
      throw new HttpError(409, { error: "seats_taken", seats: held.map((r) => r.seat) });
    }
    throw err;
  }
  return json({ holdId: id, expiresAt }, 201);
}

async function releaseHold(id: string) {
  await sql`delete from cinema.holds where id = ${id}`;
  return new Response(null, { status: 204, headers: CORS });
}

async function getSlot(url: URL) {
  const key = url.searchParams.get("key") || "";
  if (!key || key.length > 200) throw new HttpError(400, { error: "invalid_key" });
  const rows = await sql`select seat from cinema.booked_seats where slot_key = ${key}
    union select seat from cinema.held_seats where slot_key = ${key} and expires_at > now()`;
  return json({ seats: rows.map((r) => r.seat) });
}

async function getTicket(id: string) {
  const rows = await sql`select * from cinema.tickets where id = ${id}`;
  if (rows.length === 0) throw new HttpError(404, { error: "not_found" });
  return json({ ticket: await signedTicket(rows[0]) });
}

async function myTickets(req: Request) {
  const user = await requireUser(req);
  const rows = await sql`select * from cinema.tickets where user_id = ${user.id} order by created_at desc limit 100`;
  return json({ tickets: await Promise.all(rows.map(signedTicket)) });
}

async function lookupSigned(id: string, sig: string) {
  const rows = await sql`select * from cinema.tickets where id = ${id}`;
  if (rows.length === 0) return { reason: "unknown" as const, row: null };
  const expected = await sign(signFields(rows[0]));
  if (expected !== sig) return { reason: "tampered" as const, row: null };
  return { reason: "ok" as const, row: rows[0] };
}

async function validate(url: URL) {
  const id = url.searchParams.get("id") || "";
  const sig = url.searchParams.get("sig") || "";
  if (!id || !sig) return json({ valid: false, reason: "missing" });
  const { reason, row } = await lookupSigned(id, sig);
  if (!row) return json({ valid: false, reason });
  return json({ valid: true, reason: "ok", used: row.used_at !== null, ticket: publicTicket(row) });
}

async function checkin(req: Request) {
  await checkStaffPin(req);
  const body = await readBody(req);
  const id = body && typeof body.id === "string" ? body.id : "";
  const sig = body && typeof body.sig === "string" ? body.sig : "";
  if (!id || !sig) throw new HttpError(400, { error: "invalid_body" });

  const { reason, row } = await lookupSigned(id, sig);
  if (!row) return json({ result: "invalid", reason });

  const updated = await sql`update cinema.tickets set used_at = now() where id = ${id} and used_at is null returning used_at`;
  if (updated.length === 0) {
    const current = await sql`select used_at from cinema.tickets where id = ${id}`;
    return json({ result: "already_used", usedAt: current[0].used_at, ticket: publicTicket(row) });
  }
  return json({ result: "ok", usedAt: updated[0].used_at, ticket: { ...publicTicket(row), usedAt: updated[0].used_at } });
}

function publicMovie(row: Record<string, any>) {
  return {
    id: row.id, title: row.title, genre: row.genre, format: row.format, rating: row.rating,
    desc: row.description, poster: row.poster, trailer: row.trailer, wiki: row.wiki, imdb: row.imdb,
    times: row.times, active: row.active,
    genres: row.genres, duration: row.duration, age: row.age, showtimes: row.showtimes
  };
}

async function listMovies(all: boolean) {
  // /movies este lista aplicației de telefon: doar filmele care au și programul vechi (format + ore).
  const rows = all
    ? await sql`select * from cinema.movies order by id`
    : await sql`select * from cinema.movies where active and format is not null and cardinality(times) > 0 order by id`;
  return json({ movies: rows.map(publicMovie) });
}

async function listProgram() {
  const rows = await sql`select * from cinema.movies where active and jsonb_array_length(showtimes) > 0 order by position, id`;
  return json({ movies: rows.map(publicMovie) });
}

function parseMovie(body: Record<string, unknown>, partial: boolean) {
  const out: Record<string, unknown> = {};
  // Filmele noi vin cu proiecții pe săli; aplicația veche trimite format + ore.
  const modern = body.showtimes !== undefined;
  const field = (key: string, column: string, max: number, required: boolean) => {
    if (body[key] === undefined) {
      if (required) throw new HttpError(400, { error: `invalid_${key}` });
      return;
    }
    if (typeof body[key] !== "string" || (body[key] as string).length > max) throw new HttpError(400, { error: `invalid_${key}` });
    const v = (body[key] as string).trim();
    if (required && !v) throw new HttpError(400, { error: `invalid_${key}` });
    out[column] = v;
  };
  field("title", "title", 120, !partial);
  if (body.genres !== undefined) {
    const genres = body.genres;
    if (!Array.isArray(genres) || genres.length < 1 || genres.length > 5 || !genres.every((g) => text(g, 40))) {
      throw new HttpError(400, { error: "invalid_genre" });
    }
    out.genres = [...new Set(genres.map((g: string) => g.trim()))];
    out.genre = (out.genres as string[])[0];
  } else {
    field("genre", "genre", 40, !partial);
  }
  field("desc", "description", 1000, false);
  field("poster", "poster", 500, false);
  field("trailer", "trailer", 500, false);
  if (out.poster && !/^https:\/\//.test(out.poster as string)) throw new HttpError(400, { error: "invalid_poster" });
  if (out.trailer) out.trailer = youtubeId(out.trailer) || out.trailer;
  if (body.duration !== undefined) {
    const d = body.duration;
    if (!Number.isInteger(d) || (d as number) < 1 || (d as number) > 600) throw new HttpError(400, { error: "invalid_duration" });
    out.duration = d;
  }
  if (body.age !== undefined) {
    if (!AGE_RATINGS.includes(body.age as string)) throw new HttpError(400, { error: "invalid_age" });
    out.age = body.age;
  }
  if (modern) {
    const shows = body.showtimes;
    const valid = Array.isArray(shows) && shows.length >= 1 && shows.length <= 12 &&
      shows.every((s) => s && typeof s === "object" && TIME_RE.test(String(s.time)) && Number.isInteger(s.hall) && HALLS[s.hall] &&
        (s.format === undefined || HALLS[s.hall].formats.includes(s.format)));
    if (!valid) throw new HttpError(400, { error: "invalid_times" });
    out.showtimes = (shows as Showtime[]).map(({ time, hall, format }) => ({ time, hall, format: showFormat(HALLS[hall], format) }));
    if (!partial && body.rating === undefined) out.rating = "";
  }
  if (body.format !== undefined || (!partial && !modern)) {
    if (!FORMATS.includes(body.format as string)) throw new HttpError(400, { error: "invalid_format" });
    out.format = body.format;
  }
  if (body.rating !== undefined) {
    if (typeof body.rating !== "string" || !/^(10|\d)(\.\d)?$/.test(body.rating)) throw new HttpError(400, { error: "invalid_rating" });
    out.rating = body.rating;
  }
  if (body.times !== undefined || (!partial && !modern)) {
    const times = body.times;
    if (!Array.isArray(times) || times.length < 1 || times.length > 12 || !times.every((t) => typeof t === "string" && TIME_RE.test(t))) {
      throw new HttpError(400, { error: "invalid_times" });
    }
    out.times = [...new Set(times as string[])].sort();
  }
  if (body.active !== undefined) {
    if (typeof body.active !== "boolean") throw new HttpError(400, { error: "invalid_active" });
    out.active = body.active;
  }
  return out;
}

/** Două filme nu pot rula în aceeași sală în același timp. */
async function checkHalls(movie: Record<string, any>, id: number | null) {
  if (movie.active === false || !movie.showtimes?.length) return;
  const others = await sql`select title, duration, showtimes from cinema.movies where active and id <> ${id ?? 0}`;
  const spread = (m: Record<string, any>, own: boolean) =>
    (m.showtimes as { time: string; hall: number }[]).map((s) => ({ ...s, title: m.title, duration: m.duration, own }));
  const clash = scheduleConflicts([...spread(movie, true), ...others.flatMap((m) => spread(m, false))])
    .find((c: Record<string, any>) => c.first.own || c.second.own);
  if (clash) {
    throw new HttpError(409, {
      error: "hall_conflict",
      hall: clash.hall,
      shows: [clash.first, clash.second].map((s: Record<string, any>) => `${s.title} (${s.time})`)
    });
  }
}

/** Primul trailer găsit prin YouTube Data API v3 (100 de unități din cele 10.000 pe zi); "" fără cheie sau fără rezultat. */
async function findTrailer(title: string) {
  if (!youtubeKey()) return "";
  const params = new URLSearchParams({
    part: "snippet", type: "video", videoEmbeddable: "true", maxResults: "1", q: `${title} official trailer`, key: youtubeKey()
  });
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
    if (!res.ok) throw new Error(`youtube search ${res.status}`);
    const data = await res.json();
    return youtubeId(data.items?.[0]?.id?.videoId);
  } catch (err) {
    // Fără trailer filmul se salvează oricum; pagina arată căutarea pe YouTube.
    console.error(err);
    return "";
  }
}

const movieColumns = (m: Record<string, unknown>) =>
  sql((m.showtimes ? { ...m, showtimes: sql.json(m.showtimes as never) } : m) as Record<string, never>);

async function createMovie(req: Request) {
  await requireAdmin(req);
  const body = await readBody(req);
  if (!body) throw new HttpError(400, { error: "invalid_body" });
  const movie = parseMovie(body, false);
  await checkHalls(movie, null);
  if (!movie.trailer) movie.trailer = await findTrailer(movie.title as string);
  const rows = await sql`insert into cinema.movies ${movieColumns(movie)} returning *`;
  return json({ movie: publicMovie(rows[0]) }, 201);
}

async function updateMovie(req: Request, id: number) {
  await requireAdmin(req);
  const body = await readBody(req);
  if (!body) throw new HttpError(400, { error: "invalid_body" });
  const patch = parseMovie(body, true);
  if (Object.keys(patch).length === 0) throw new HttpError(400, { error: "empty_patch" });
  const current = await sql`select * from cinema.movies where id = ${id}`;
  if (current.length === 0) throw new HttpError(404, { error: "not_found" });
  if (patch.showtimes || patch.active || patch.duration) await checkHalls({ ...current[0], ...patch }, id);
  const rows = await sql`update cinema.movies set ${movieColumns(patch)} where id = ${id} returning *`;
  return json({ movie: publicMovie(rows[0]) });
}

async function stats(req: Request) {
  await requireAdmin(req);
  const [totals] = await sql`select count(*)::int as count, coalesce(sum(price), 0)::float as revenue,
    count(used_at)::int as used from cinema.tickets`;
  const byMovie = await sql`select movie_title as title, count(*)::int as count, sum(price)::float as revenue
    from cinema.tickets group by movie_title order by revenue desc`;
  const recent = await sql`select * from cinema.tickets order by created_at desc limit 30`;
  return json({
    count: totals.count,
    revenue: totals.revenue,
    used: totals.used,
    byMovie,
    recent: recent.map((r) => ({ ...publicTicket(r), email: r.email, paidWithStripe: r.stripe_session !== null }))
  });
}

async function stripe(path: string, params: Record<string, string> | null) {
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method: params ? "POST" : "GET",
    headers: { Authorization: `Bearer ${stripeKey()}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params ? new URLSearchParams(params) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`stripe ${path} ${res.status} ${data?.error?.message}`);
  return data;
}

async function createCheckout(req: Request) {
  if (!stripeKey()) throw new HttpError(503, { error: "stripe_not_configured" });
  const body = await readBody(req);
  if (!body) throw new HttpError(400, { error: "invalid_body" });
  const user = await currentUser(req);
  const order = await parseAnyOrder(body, user);
  const holdId = typeof body.holdId === "string" ? body.holdId : "";
  const returnUrl = typeof body.returnUrl === "string" && RETURN_URL_RE.test(body.returnUrl) ? body.returnUrl : "";
  if (!holdId || !returnUrl) throw new HttpError(400, { error: "invalid_fields" });

  const held = await sql`select count(*)::int as n from cinema.held_seats
    where hold_id = ${holdId} and slot_key = ${order.slotKey} and seat = any(${order.seats}) and expires_at > now()`;
  if (held[0].n !== order.seats.length) throw new HttpError(409, { error: "hold_expired" });

  if (order.price === 0) {
    const row = await bookTicket(order, { holdId, userId: user?.id });
    return json({ ticket: await signedTicket(row) }, 201);
  }

  if (order.wheelId) await claimWheel(sql, order.wheelId, holdId);
  await sql`update cinema.holds set expires_at = now() + make_interval(mins => ${CHECKOUT_HOLD_MINUTES}) where id = ${holdId}`;
  await sql`update cinema.held_seats set expires_at = now() + make_interval(mins => ${CHECKOUT_HOLD_MINUTES}) where hold_id = ${holdId}`;

  const session = await stripe("/checkout/sessions", {
    mode: "payment",
    customer_email: order.email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "ron",
    "line_items[0][price_data][unit_amount]": String(Math.round(order.price * 100)),
    "line_items[0][price_data][product_data][name]": `${order.movieTitle} [${order.format}${order.hall ? `, sala ${order.hall}` : ""}]`,
    "line_items[0][price_data][product_data][description]": `${order.date}, ${order.time} — locuri ${order.seats.join(", ")}`,
    success_url: `${SELF_URL}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SELF_URL}/checkout/return?hold=${holdId}&canceled=1`,
    expires_at: String(Math.floor(Date.now() / 1000) + CHECKOUT_HOLD_MINUTES * 60 + 60),
    "metadata[hold_id]": holdId
  });
  await sql`insert into cinema.checkouts (session_id, hold_id, user_id, return_url, payload)
    values (${session.id}, ${holdId}, ${user?.id ?? null}, ${returnUrl}, ${sql.json(order)})`;
  return json({ url: session.url, sessionId: session.id }, 201);
}

async function checkoutReturn(url: URL) {
  const sessionId = url.searchParams.get("session_id") || "";
  const holdId = url.searchParams.get("hold") || "";
  const rows = sessionId
    ? await sql`select session_id, return_url from cinema.checkouts where session_id = ${sessionId}`
    : await sql`select session_id, return_url from cinema.checkouts where hold_id = ${holdId} order by created_at desc limit 1`;
  if (rows.length === 0) throw new HttpError(404, { error: "not_found" });
  const status = url.searchParams.get("canceled") ? "canceled" : "success";
  const target = rows[0].return_url as string;
  const sep = target.includes("?") ? "&" : "?";
  return new Response(null, {
    status: 302,
    headers: { ...CORS, Location: `${target}${sep}session_id=${encodeURIComponent(rows[0].session_id)}&status=${status}` }
  });
}

async function confirmCheckout(req: Request) {
  const body = await readBody(req);
  const sessionId = body && typeof body.sessionId === "string" ? body.sessionId : "";
  if (!sessionId) throw new HttpError(400, { error: "invalid_body" });
  const existing = await sql`select * from cinema.tickets where stripe_session = ${sessionId}`;
  if (existing.length > 0) return json({ ticket: await signedTicket(existing[0]) });

  const rows = await sql`select * from cinema.checkouts where session_id = ${sessionId}`;
  if (rows.length === 0) throw new HttpError(404, { error: "not_found" });
  const session = await stripe(`/checkout/sessions/${encodeURIComponent(sessionId)}`, null);
  if (session.payment_status !== "paid") return json({ status: "unpaid" }, 402);

  const checkout = rows[0];
  try {
    const row = await bookTicket(checkout.payload as Order, { holdId: checkout.hold_id, userId: checkout.user_id, stripeSession: sessionId });
    return json({ ticket: await signedTicket(row) }, 201);
  } catch (err) {
    if (err instanceof HttpError && err.status === 409) {
      await stripe("/refunds", { payment_intent: session.payment_intent });
      throw new HttpError(409, { ...err.body, refunded: true });
    }
    throw err;
  }
}

async function route(req: Request) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?cinema-api/, "") || "/";
  const m = req.method;
  if (m === "GET" && path === "/config") return json({ stripe: Boolean(stripeKey()), holdMinutes: HOLD_MINUTES, api: API_VERSION });
  if (m === "GET" && path === "/slot") return getSlot(url);
  if (m === "GET" && path === "/movies") return listMovies(false);
  if (m === "GET" && path === "/program") return listProgram();
  if (m === "POST" && path === "/holds") return createHold(req);
  if (m === "DELETE" && path.startsWith("/holds/")) return releaseHold(decodeURIComponent(path.slice(7)));
  if (m === "POST" && path === "/tickets") return createTicket(req);
  if (m === "GET" && path.startsWith("/tickets/")) return getTicket(decodeURIComponent(path.slice(9)));
  if (m === "GET" && path === "/validate") return validate(url);
  if (m === "POST" && path === "/checkin") return checkin(req);
  if (m === "POST" && path === "/auth/register") return register(req);
  if (m === "POST" && path === "/auth/login") {
    const { email, password } = credentials(await readBody(req));
    return login(email, password);
  }
  if (m === "POST" && path === "/auth/refresh") return refresh(req);
  if (m === "GET" && path === "/me") return json({ user: await requireUser(req) });
  if (m === "GET" && path === "/me/tickets") return myTickets(req);
  if (m === "GET" && path === "/me/loyalty") return myLoyalty(req);
  if (m === "POST" && path === "/me/name") return saveName(req);
  if (m === "POST" && path === "/wheel/spin") return spinWheel(req);
  if (m === "POST" && path === "/admin/claim") return claimAdmin(req);
  if (m === "GET" && path === "/admin/stats") return stats(req);
  if (m === "GET" && path === "/admin/movies") return requireAdmin(req).then(() => listMovies(true));
  if (m === "POST" && path === "/admin/movies") return createMovie(req);
  const movieMatch = /^\/admin\/movies\/(\d+)$/.exec(path);
  if (m === "PUT" && movieMatch) return updateMovie(req, Number(movieMatch[1]));
  if (m === "POST" && path === "/checkout") return createCheckout(req);
  if (m === "GET" && path === "/checkout/return") return checkoutReturn(url);
  if (m === "POST" && path === "/checkout/confirm") return confirmCheckout(req);
  throw new HttpError(404, { error: "not_found" });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    return await route(req);
  } catch (err) {
    if (err instanceof HttpError) return json(err.body, err.status);
    console.error(err);
    return json({ error: "server_error" }, 500);
  }
});
