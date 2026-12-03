import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 3, prepare: false });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-staff-pin",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};
const ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SEAT_RE = /^R[1-7]L([1-9]|1[0-2])$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATS = ["IMAX", "4DX", "VIP"];
const PIN_WINDOW_MIN = 10;
const PIN_MAX_FAILURES = 5;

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

function newTicketId() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  let suffix = "";
  for (const b of bytes) suffix += ID_ALPHABET[b % ID_ALPHABET.length];
  return `NIII7-${suffix}`;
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

async function createTicket(req: Request) {
  const body = await readBody(req);
  if (!body) return json({ error: "invalid_body" }, 400);

  const movieTitle = text(body.movieTitle, 120);
  const date = text(body.date, 60);
  const slotKey = text(body.slotKey, 200);
  const email = text(body.email, 200);
  const time = typeof body.time === "string" && /^\d{2}:\d{2}$/.test(body.time) ? body.time : null;
  const format = FORMATS.includes(body.format) ? body.format : null;
  const snacksText = typeof body.snacksText === "string" ? body.snacksText.slice(0, 200) : "";
  const price = Number(body.price);
  const seats = Array.isArray(body.seats) ? body.seats : [];

  if (!movieTitle || !date || !slotKey || !time || !format || !email || !EMAIL_RE.test(email)) {
    return json({ error: "invalid_fields" }, 400);
  }
  if (!Number.isFinite(price) || price < 0 || price > 5000) return json({ error: "invalid_price" }, 400);
  if (seats.length < 1 || seats.length > 8 || new Set(seats).size !== seats.length || !seats.every((s: unknown) => typeof s === "string" && SEAT_RE.test(s))) {
    return json({ error: "invalid_seats" }, 400);
  }

  const id = newTicketId();
  try {
    await sql.begin(async (tx) => {
      await tx`insert into cinema.tickets (id, movie_title, format, show_date, show_time, seats, snacks_text, price, email, slot_key)
        values (${id}, ${movieTitle}, ${format}, ${date}, ${time}, ${seats}, ${snacksText}, ${price}, ${email}, ${slotKey})`;
      for (const seat of seats) {
        await tx`insert into cinema.booked_seats (slot_key, seat, ticket_id) values (${slotKey}, ${seat}, ${id})`;
      }
    });
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      const taken = await sql`select seat from cinema.booked_seats where slot_key = ${slotKey} and seat = any(${seats})`;
      return json({ error: "seats_taken", seats: taken.map((r) => r.seat) }, 409);
    }
    console.error(err);
    return json({ error: "server_error" }, 500);
  }

  const row = { id, movie_title: movieTitle, format, show_date: date, show_time: time, seats, snacks_text: snacksText, price, created_at: new Date().toISOString(), used_at: null };
  const sig = await sign(signFields(row));
  return json({ ticket: { ...publicTicket(row), sig } }, 201);
}

async function getSlot(url: URL) {
  const key = url.searchParams.get("key") || "";
  if (!key || key.length > 200) return json({ error: "invalid_key" }, 400);
  const rows = await sql`select seat from cinema.booked_seats where slot_key = ${key}`;
  return json({ seats: rows.map((r) => r.seat) });
}

async function getTicket(id: string) {
  const rows = await sql`select * from cinema.tickets where id = ${id}`;
  if (rows.length === 0) return json({ error: "not_found" }, 404);
  const sig = await sign(signFields(rows[0]));
  return json({ ticket: { ...publicTicket(rows[0]), sig } });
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
  const pin = req.headers.get("x-staff-pin") || "";
  const failures = await sql`select count(*)::int as n from cinema.pin_failures where at > now() - make_interval(mins => ${PIN_WINDOW_MIN})`;
  if (failures[0].n >= PIN_MAX_FAILURES) return json({ error: "too_many_attempts" }, 429);

  const expectedHash = await configValue("staff_pin_hash");
  const digest = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin)));
  if (digest !== expectedHash) {
    await sql`insert into cinema.pin_failures default values`;
    return json({ error: "bad_pin" }, 401);
  }

  const body = await readBody(req);
  const id = body && typeof body.id === "string" ? body.id : "";
  const sig = body && typeof body.sig === "string" ? body.sig : "";
  if (!id || !sig) return json({ error: "invalid_body" }, 400);

  const { reason, row } = await lookupSigned(id, sig);
  if (!row) return json({ result: "invalid", reason });

  const updated = await sql`update cinema.tickets set used_at = now() where id = ${id} and used_at is null returning used_at`;
  if (updated.length === 0) {
    const current = await sql`select used_at from cinema.tickets where id = ${id}`;
    return json({ result: "already_used", usedAt: current[0].used_at, ticket: publicTicket(row) });
  }
  return json({ result: "ok", usedAt: updated[0].used_at, ticket: publicTicket(row) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/(functions\/v1\/)?cinema-api/, "") || "/";
  try {
    if (req.method === "GET" && route === "/slot") return await getSlot(url);
    if (req.method === "POST" && route === "/tickets") return await createTicket(req);
    if (req.method === "GET" && route.startsWith("/tickets/")) return await getTicket(decodeURIComponent(route.slice("/tickets/".length)));
    if (req.method === "GET" && route === "/validate") return await validate(url);
    if (req.method === "POST" && route === "/checkin") return await checkin(req);
    return json({ error: "not_found" }, 404);
  } catch (err) {
    console.error(err);
    return json({ error: "server_error" }, 500);
  }
});
