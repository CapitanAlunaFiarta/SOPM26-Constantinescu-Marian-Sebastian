// Regulile comune pentru site și server: săli, prețuri, snack bar, club, roată, calendar.
// Site-ul le importă prin src/data/catalog.js, deci o modificare aici se aplică în ambele locuri.

export const API_VERSION = 2;
export const TIMEZONE = "Europe/Bucharest";
export const MAX_DAYS_AHEAD = 30;
export const MAX_SEATS_PER_ORDER = 8;
export const MAX_SNACK_QTY = 20;

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* ---------- Săli ---------- */

/** Prețul unui bilet depinde de proiecție, nu de sală: aceeași sală poate rula și 2D, și 3D. */
export const FORMAT_PRICES = { IMAX: 48, "4DX": 52, "3D": 36, "2D": 30, VIP: 60 };

// Un rând este o listă de blocuri [coloana de start, număr de locuri]; între blocuri este culoar.
// Locurile se numerotează de la stânga la dreapta, fără pauză la culoar.
const block = (start, count) => [start, count];
const times = (n, row) => Array.from({ length: n }, () => row);
const WHEELCHAIR = "wheelchair";

const LAYOUTS = {
  imax: {
    cols: 39,
    rows: [
      ...times(2, [block(8, 23)]),
      [block(5, 29)],
      [block(4, 31)],
      [block(4, 32)],
      [block(3, 33)],
      [block(2, 35)],
      ...times(4, [block(0, 39)]),
      [block(2, 36)]
    ]
  },
  vip: {
    cols: 10,
    rows: [
      // Locul 6 este un spațiu pentru fotoliu rulant, cât două scaune.
      [block(0, 5), [5, 1, WHEELCHAIR], block(7, 3)],
      ...times(3, [block(0, 10)])
    ]
  },
  "4dx": {
    cols: 19,
    rows: [
      [block(0, 4), block(5, 4), block(10, 4)],
      ...times(8, [block(0, 4), block(5, 4), block(10, 4), block(15, 4)])
    ]
  },
  large: {
    cols: 22,
    walkways: { 3: 2 }, // înaintea rândului 3 este un culoar lat cât două rânduri
    rows: [
      ...times(2, [block(0, 19)]),
      [block(0, 12)],
      ...times(7, [block(0, 17)]),
      ...times(3, [block(0, 17), block(18, 2)]),
      [block(0, 9), block(11, 6), block(18, 2)],
      [block(0, 11), block(12, 10)]
    ]
  },
  small: {
    cols: 18,
    walkways: { 3: 1 },
    rows: [
      ...times(2, [block(3, 14)]),
      [block(3, 5), block(14, 4)],
      ...times(5, [block(3, 6), block(11, 7)]),
      [block(0, 9), block(11, 7)],
      [block(0, 5), block(7, 11)],
      [block(0, 7)]
    ]
  }
};

function makeHall(id, kind, formats, description) {
  const { cols, rows, walkways = {} } = LAYOUTS[kind];
  const layout = rows.map((blocks, i) => {
    let number = 0;
    return {
      row: i + 1,
      walkway: walkways[i + 1] || 0,
      blocks: blocks.map(([start, count, type]) => ({
        start,
        wheelchair: type === WHEELCHAIR,
        seats: Array.from({ length: count }, (_, k) => ({ number: ++number, col: start + k }))
      })),
      seatCount: number
    };
  });
  return { id, kind, formats, description, cols, rows: rows.length, layout };
}

const smallHall = (id) => makeHall(id, "small", ["2D", "3D"], "Sală mică, pentru proiecții 2D și 3D");
const largeHall = (id) => makeHall(id, "large", ["3D", "2D"], "Sală mare, pentru proiecții 2D și 3D");
const hall4DX = (id) => makeHall(id, "4dx", ["4DX"], "Platforme mobile de câte 4 scaune");

export const HALLS = Object.fromEntries(
  [
    smallHall(1), smallHall(2), smallHall(3), smallHall(4),
    largeHall(5), largeHall(6), largeHall(7),
    hall4DX(8), hall4DX(9),
    makeHall(10, "imax", ["IMAX"], "Cea mai mare sală, amfiteatru curbat"),
    makeHall(11, "vip", ["VIP"], "Fotolii rabatabile din piele")
  ].map((h) => [h.id, h])
);

export const FORMATS = ["IMAX", "4DX", "3D", "2D", "VIP"];
/** Clasificarea americană (MPA). */
export const AGE_RATINGS = ["G", "PG", "PG-13", "R", "NC-17"];

/** Formatul unei proiecții; dacă lipsește sau nu se potrivește cu sala, primul format al sălii. */
export const showFormat = (hall, format) => (hall.formats.includes(format) ? format : hall.formats[0]);
export const hallCapacity = (hall) => hall.layout.reduce((sum, r) => sum + r.seatCount, 0);
export const hallLabel = (hall, format) => `${showFormat(hall, format)} · Sala ${hall.id}`;

const SEAT_RE = /^R([1-9]\d?)L([1-9]\d?)$/;

export function isSeatInHall(seat, hall) {
  const m = SEAT_RE.exec(String(seat));
  return Boolean(m) && Number(m[2]) <= (hall.layout[m[1] - 1]?.seatCount ?? 0);
}

/* ---------- Locurile ideale (AI) și unghiul de vizionare ---------- */

// Dimensiuni aproximative: lățimea unui scaun, distanța dintre rânduri și până la primul rând, lățimea ecranului.
const SEAT_WIDTH_M = 0.55;
const ROW_DEPTH_M = 1;
const FIRST_ROW_M = 4;
const SCREEN_WIDTH_M = { imax: 24, large: 16, small: 11, "4dx": 12, vip: 9 };
// Locul clasic cu cea mai bună vedere: pe mijloc, la aproximativ două treimi din adâncimea sălii.
const SWEET_SPOT_DEPTH = 2 / 3;

function seatGeometry(hall, seatId) {
  const m = SEAT_RE.exec(String(seatId));
  const row = m && hall.layout[m[1] - 1];
  const seat = row?.blocks.flatMap((b) => b.seats).find((s) => s.number === Number(m[2]));
  if (!seat) return null;
  const walkways = hall.layout.slice(0, row.row).reduce((sum, r) => sum + r.walkway, 0);
  return {
    distance: FIRST_ROW_M + (row.row - 1 + walkways) * ROW_DEPTH_M,
    offset: (seat.col + 0.5 - hall.cols / 2) * SEAT_WIDTH_M,
    depth: hall.rows > 1 ? (row.row - 1) / (hall.rows - 1) : 0,
    side: (seat.col + 0.5) / hall.cols * 2 - 1
  };
}

const toDeg = (rad) => Math.round((rad * 180) / Math.PI) || 0;

/**
 * Cum se vede ecranul de pe un loc: `side` = cu câte grade e ecranul spre stânga (negativ) sau dreapta,
 * `field` = câte grade din privire ocupă ecranul, `distance` = metri până la ecran. null dacă locul nu există.
 */
export function viewAngle(hall, seatId) {
  const g = seatGeometry(hall, seatId);
  if (!g) return null;
  return {
    side: toDeg(Math.atan2(-g.offset, g.distance)),
    field: toDeg(2 * Math.atan2(SCREEN_WIDTH_M[hall.kind] / 2, g.distance)),
    distance: Math.round(g.distance)
  };
}

/**
 * Cele mai bune `count` locuri alăturate și libere: în același bloc de scaune, cât mai aproape de mijloc
 * și de două treimi din sală. Spațiile pentru fotoliu rulant nu sunt alese. null dacă nu există.
 */
export function bestSeats(hall, occupied = [], count = 2) {
  const taken = new Set(occupied);
  let best = null;
  for (const { row, blocks } of hall.layout) {
    for (const block of blocks) {
      if (block.wheelchair) continue;
      for (let i = 0; i + count <= block.seats.length; i++) {
        const seats = block.seats.slice(i, i + count).map((s) => `R${row}L${s.number}`);
        if (seats.some((id) => taken.has(id))) continue;
        const first = seatGeometry(hall, seats[0]);
        const last = seatGeometry(hall, seats[count - 1]);
        const score = Math.abs((first.depth + last.depth) / 2 - SWEET_SPOT_DEPTH) + Math.abs((first.side + last.side) / 2);
        if (!best || score < best.score) best = { seats, score };
      }
    }
  }
  return best && best.seats;
}

/* ---------- Trailere YouTube ---------- */

const YOUTUBE_ID_RE = /^[\w-]{11}$/;
const YOUTUBE_URL_RE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;

/** ID-ul videoclipului dintr-un link YouTube (watch, youtu.be, embed, shorts) sau din ID-ul simplu; "" dacă nu e YouTube. */
export function youtubeId(value) {
  const text = String(value ?? "").trim();
  if (YOUTUBE_ID_RE.test(text)) return text;
  return YOUTUBE_URL_RE.exec(text)?.[1] ?? "";
}

/* ---------- Proiecții și calendar ---------- */

const SHOW_KEY_RE = /^m(\d{1,9})_h(\d{1,2})_(\d{4}-\d{2}-\d{2})_(([01]\d|2[0-3]):[0-5]\d)$/;

export const showKey = (movieId, hallId, isoDate, time) => `m${movieId}_h${hallId}_${isoDate}_${time}`;

export function parseShowKey(key) {
  const m = SHOW_KEY_RE.exec(String(key ?? ""));
  if (!m || !HALLS[m[2]] || !isIsoDate(m[3])) return null;
  return { movieId: Number(m[1]), hallId: Number(m[2]), isoDate: m[3], time: m[4] };
}

export const MONTHS_RO = [
  "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
  "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"
];
export const DAYS_RO = ["Duminică", "Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă"];

const utc = (iso) => new Date(`${iso}T00:00:00Z`);

export function isIsoDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso ?? ""))) return false;
  const d = utc(iso);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

export function addDays(iso, days) {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dateLabel(iso) {
  const d = utc(iso);
  return `${DAYS_RO[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS_RO[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Data și ora de la cinema (Brașov), indiferent de fusul orar al dispozitivului. */
export function cinemaNow(date = new Date()) {
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: TIMEZONE, hourCycle: "h23",
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
      }).formatToParts(date).map((p) => [p.type, p.value])
    );
    return { today: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
  } catch {
    // shortcut: un telefon fără fusuri orare în Intl folosește ora lui; în România e aceeași.
    const p = (n) => String(n).padStart(2, "0");
    return { today: `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`, time: `${p(date.getHours())}:${p(date.getMinutes())}` };
  }
}

export function isShowOpen(isoDate, time, now) {
  if (isoDate < now.today || isoDate > addDays(now.today, MAX_DAYS_AHEAD)) return false;
  return isoDate > now.today || time > now.time;
}

const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const DEFAULT_DURATION = 150;

/** Proiecțiile care se suprapun în aceeași sală. Intrare: [{ title, duration, hall, time }]. */
export function scheduleConflicts(shows) {
  const conflicts = [];
  const sorted = [...shows].sort((a, b) => a.hall - b.hall || a.time.localeCompare(b.time));
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (prev.hall === cur.hall && toMinutes(prev.time) + (prev.duration || DEFAULT_DURATION) > toMinutes(cur.time)) {
      conflicts.push({ hall: cur.hall, first: prev, second: cur });
    }
  }
  return conflicts;
}

/* ---------- Snack bar ---------- */

/** Produse cu mărime și un gust la alegere. Din ele sunt făcute și meniurile. */
export const SIZED_SNACKS = {
  popcorn: { name: "Popcorn", optionLabel: "Gust", options: ["Sărat", "Cu unt", "Cu brânză", "Cu caramel"], sizes: { Mic: 18, Mediu: 22, Mare: 28 } },
  nachos: { name: "Nachos", optionLabel: "Sos", options: ["Cheddar", "Salsa", "Sweet chilli"], sizes: { Mic: 22, Mediu: 26, Mare: 32 } },
  drink: { name: "Suc", optionLabel: "Băutură", options: ["Pepsi", "Pepsi Max", "Mirinda", "7UP", "Lipton piersică", "Lipton lămâie"], sizes: { Mic: 12, Mediu: 14, Mare: 17 } }
};

/** group: "bottle" sau "sweet"; softDrink = răcoritoare, deja inclusă în biletul VIP. */
export const SNACK_EXTRAS = [
  { id: "apa-plata", name: "Apă plată 0.5L", price: 9, group: "bottle" },
  { id: "apa-minerala", name: "Apă minerală 0.5L", price: 9, group: "bottle" },
  { id: "prigat", name: "Prigat 0.5L", price: 12, group: "bottle", softDrink: true },
  { id: "mms", name: "M&M's", price: 15, group: "sweet" },
  { id: "maltesers", name: "Maltesers", price: 15, group: "sweet" },
  { id: "haribo", name: "Haribo", price: 13, group: "sweet" },
  { id: "sour-patch", name: "Sour Patch Kids", price: 15, group: "sweet" },
  { id: "inghetata", name: "Înghețată la pahar", price: 18, group: "sweet" }
];

/** people = pentru câte locuri îl recomandăm; items = [produs, mărime]. */
export const SNACK_MENUS = [
  { id: "solo", name: "Meniu Solo", people: 1, price: 34, description: "Popcorn mediu și un suc mare", items: [["popcorn", "Mediu"], ["drink", "Mare"]] },
  { id: "nachos", name: "Meniu Nachos", people: 1, price: 38, description: "Nachos mediu și un suc mare", items: [["nachos", "Mediu"], ["drink", "Mare"]] },
  { id: "duo", name: "Meniu Duo", people: 2, price: 54, description: "Popcorn mare și două sucuri mari", items: [["popcorn", "Mare"], ["drink", "Mare"], ["drink", "Mare"]] },
  {
    id: "familie", name: "Meniu Familie", people: 4, price: 102, description: "Două popcorn mari și patru sucuri mari",
    items: [["popcorn", "Mare"], ["popcorn", "Mare"], ["drink", "Mare"], ["drink", "Mare"], ["drink", "Mare"], ["drink", "Mare"]]
  }
];

/** Biletul VIP include deja popcorn, nachos și răcoritoare, deci acolo vindem doar restul. */
export const snacksIncluded = (format) => format === "VIP";

/** Cât costă separat produsele dintr-un meniu. */
export const menuValue = (menu) => menu.items.reduce((sum, [type, size]) => sum + SIZED_SNACKS[type].sizes[size], 0);

/** Meniul potrivit pentru numărul de locuri alese. */
export const menuFor = (people) => SNACK_MENUS.find((m) => m.people >= people) || SNACK_MENUS.at(-1);

function sizedName(type, size, option) {
  const kind = size.toLowerCase();
  if (type === "drink") return `${option} ${kind}`;
  return `${SIZED_SNACKS[type].name} ${kind} ${type === "nachos" ? "cu sos " : ""}${option.toLowerCase()}`;
}

const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, String(key));
/** Refill-ul gratuit al membrilor este la sucul mare, luat separat sau într-un meniu. */
const hasRefill = (type, size) => type === "drink" && size === "Mare";

/** Verifică o alegere din snack bar și îi dă cheie, nume și preț. Întoarce null dacă nu există în ofertă. */
export function resolveSnack(item) {
  if (!item || typeof item !== "object") return null;
  const { type, size, option, id, picks } = item;

  if (own(SIZED_SNACKS, type)) {
    const product = SIZED_SNACKS[type];
    if (!own(product.sizes, size) || !product.options.includes(option)) return null;
    return { key: `${type}|${size}|${option}`, name: sizedName(type, size, option), price: product.sizes[size], refill: hasRefill(type, size) };
  }
  if (type === "extra") {
    const product = SNACK_EXTRAS.find((p) => p.id === id);
    return product ? { key: `extra|${id}`, name: product.name, price: product.price, refill: false } : null;
  }
  if (type === "menu") {
    const menu = SNACK_MENUS.find((m) => m.id === id);
    if (!menu || !Array.isArray(picks) || picks.length !== menu.items.length) return null;
    if (!menu.items.every(([kind], i) => SIZED_SNACKS[kind].options.includes(picks[i]))) return null;
    const names = menu.items.map(([kind, itemSize], i) => sizedName(kind, itemSize, picks[i]).replace(/^(Popcorn|Nachos)/, (w) => w.toLowerCase()));
    const parts = [...new Set(names)].map((name) => {
      const count = names.filter((n) => n === name).length;
      return count > 1 ? `${count}x ${name}` : name;
    });
    return {
      key: `menu|${id}|${picks.join("|")}`,
      name: `${menu.name} (${parts.join(", ")})`,
      price: menu.price,
      refill: menu.items.some(([kind, itemSize]) => hasRefill(kind, itemSize))
    };
  }
  return null;
}

/** Coșul complet: liniile rezolvate sau null dacă ceva nu este valid. */
export function resolveCart(cart) {
  if (!Array.isArray(cart) || cart.length > 30) return null;
  const lines = [];
  for (const item of cart) {
    const product = resolveSnack(item);
    if (!product || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > MAX_SNACK_QTY) return null;
    lines.push({ ...product, qty: item.qty });
  }
  return lines;
}

export const cartTotal = (lines) => lines.reduce((sum, l) => sum + l.price * l.qty, 0);

export function describeCart(lines, freeRefill = false) {
  if (lines.length === 0) return "Fără snacks-uri";
  const text = `Snacks: ${lines.map((l) => `${l.qty}x ${l.name}`).join(", ")}`;
  return freeRefill && lines.some((l) => l.refill) ? `${text}. Refill gratuit inclus` : text;
}

/* ---------- Clubul de membri ---------- */

/** Fiecare nivel păstrează avantajele celui dinainte și adaugă ceva nou. Punctele nu expiră și nu se consumă. */
export const LOYALTY_TIERS = [
  { level: 1, id: "black", minPoints: 0, nextAt: 300, snackPercent: 10, freeRefill: false, ticketPercent: 0 },
  { level: 2, id: "silver", minPoints: 300, nextAt: 800, snackPercent: 15, freeRefill: true, ticketPercent: 0 },
  { level: 3, id: "gold", minPoints: 800, nextAt: null, snackPercent: 25, freeRefill: true, ticketPercent: 10 }
];

/** Un punct pentru fiecare leu plătit, la bilete și la snack bar. */
export const pointsFor = (totalRon) => Math.floor(Math.max(0, Number(totalRon) || 0));
export const tierFor = (points) => [...LOYALTY_TIERS].reverse().find((t) => points >= t.minPoints) || LOYALTY_TIERS[0];

/* ---------- Roata Norocului și coduri ---------- */

export const WHEEL_PERCENTS = [5, 10, 15];
export const PERCENT_CODES = ["STUDENT20", "CORPULN", "VIP15", "NIII7PRO"];
const PERCENT_DISCOUNT = 0.2;
const FREE_VIP_CAP = 150;

export const isKnownPromo = (code) => code === "FREEVIP2" || PERCENT_CODES.includes(code);

export function computeDiscount(promo, ticketsTotal, snacksTotal) {
  if (promo === "FREEVIP2") return Math.min(ticketsTotal, FREE_VIP_CAP);
  if (PERCENT_CODES.includes(promo)) return round2((ticketsTotal + snacksTotal) * PERCENT_DISCOUNT);
  return 0;
}

/**
 * Totalul comenzii. Întâi reducerile cardului de membru (snack bar și, la nivelul 3, bilete), apoi un cod
 * promoțional sau reducerea de la roată. Codul și roata nu se cumulează: codul are prioritate.
 */
export function priceOrder({ ticketsTotal, snacksTotal, tier = null, wheelPercent = 0, promo = "" }) {
  const ticketDiscount = round2((ticketsTotal * (tier?.ticketPercent || 0)) / 100);
  const snackDiscount = round2((snacksTotal * (tier?.snackPercent || 0)) / 100);
  const ticketsNet = round2(ticketsTotal - ticketDiscount);
  const snacksNet = round2(snacksTotal - snackDiscount);
  const promoDiscount = computeDiscount(promo, ticketsNet, snacksNet);
  const wheelDiscount = isKnownPromo(promo) ? 0 : round2(((ticketsNet + snacksNet) * wheelPercent) / 100);
  const total = Math.max(0, round2(ticketsNet + snacksNet - promoDiscount - wheelDiscount));
  return { ticketsTotal, snacksTotal, ticketDiscount, snackDiscount, promoDiscount, wheelDiscount, total, points: pointsFor(total) };
}
