import {
  buildTicketQrValue, createTicketId, generateOccupiedSeats, parseTicketQr, verifyTicketQr
} from "../lib/tickets";
import { planReminder } from "../lib/reminders";
import { dayLabel, parseRomanianDateTime } from "../lib/dates";
import { HALLS, bestSeats, dateLabel, priceOrder, resolveCart, cartTotal, describeCart, LOYALTY_TIERS } from "../lib/catalog";
import { MOVIES_DATA } from "../lib/movies";
import { addToCart, changeQty } from "../lib/cart";
import { validatePaymentForm } from "../lib/validation";

jest.mock("expo-notifications", () => ({}));

const fields = {
  id: "NIII7-ABC-XY23Z",
  film: "Spider-Man: Across the Spider-Verse",
  data: "Vineri, 4 Decembrie 2026",
  ora: "19:00",
  locuri: "R4L6, R4L7",
  format: "4DX"
};

describe("QR bilet", () => {
  test("un bilet generat se validează", () => {
    const result = verifyTicketQr(buildTicketQrValue(fields));
    expect(result.valid).toBe(true);
    expect(result.fields).toEqual(fields);
  });

  test("datele modificate sunt respinse", () => {
    const qr = buildTicketQrValue(fields).replace("R4L6", "R1L1");
    expect(verifyTicketQr(qr)).toMatchObject({ valid: false, reason: "tampered" });
  });

  test("lipsa semnăturii și a câmpurilor se detectează", () => {
    const unsigned = buildTicketQrValue(fields).replace(/&sig=.*$/, "");
    expect(verifyTicketQr(unsigned).reason).toBe("unsigned");
    expect(verifyTicketQr("niii7://validare?id=1").reason).toBe("missing");
  });

  test("un cod străin nu e bilet", () => {
    expect(verifyTicketQr("https://example.com").reason).toBe("foreign");
    expect(parseTicketQr("")).toBeNull();
  });

  test("acceptă link-ul generat de versiunea web (spații ca +)", () => {
    const web = buildTicketQrValue(fields)
      .replace("niii7://", "http://192.168.1.5:5173/")
      .replace(/%20/g, "+");
    expect(verifyTicketQr(web).valid).toBe(true);
  });
});

describe("locuri și id", () => {
  test("locurile ocupate sunt deterministe, din sala reală, fără spațiul pentru fotoliu rulant", () => {
    const key = "m11_h11_2026-12-17_20:00";
    const a = generateOccupiedSeats(key, HALLS[11]);
    expect(a).toEqual(generateOccupiedSeats(key, HALLS[11]));
    expect(a).not.toContain("R1L6");
    expect(a.length).toBeGreaterThanOrEqual(4);
    expect(generateOccupiedSeats("m11_h10_2026-12-17_17:15", HALLS[10]).length).toBeGreaterThan(40);
  });

  test("AI-ul ocolește locurile ocupate", () => {
    const taken = generateOccupiedSeats("m11_h10_2026-12-17_17:15", HALLS[10]);
    const seats = bestSeats(HALLS[10], taken, 3);
    expect(seats).toHaveLength(3);
    expect(seats.some((s) => taken.includes(s))).toBe(false);
  });

  test("id-ul are formatul așteptat", () => {
    expect(createTicketId(1000)).toMatch(/^NIII7-[0-9A-Z]+-[A-Z2-9]{5}$/);
  });
});

describe("memento", () => {
  const start = new Date(2026, 11, 4, 19, 0);
  test("programat cu o oră înainte", () => {
    const now = new Date(2026, 11, 3, 8, 0).getTime();
    const plan = planReminder(start, now);
    expect(plan.status).toBe("scheduled");
    expect(plan.at.getTime()).toBe(new Date(2026, 11, 4, 18, 0).getTime());
  });

  test("sub o oră înainte vine în câteva secunde", () => {
    const now = new Date(2026, 11, 4, 18, 30).getTime();
    const plan = planReminder(start, now);
    expect(plan.status).toBe("soon");
    expect(plan.at.getTime() - now).toBe(5000);
  });

  test("după începerea filmului nu se programează nimic", () => {
    expect(planReminder(start, new Date(2026, 11, 4, 19, 1).getTime()).status).toBe("past");
  });
});

describe("date", () => {
  test("parsează data românească și durata", () => {
    const { startDate, endDate } = parseRomanianDateTime("Vineri, 4 Decembrie 2026", "19:00");
    expect(startDate).toEqual(new Date(2026, 11, 4, 19, 0));
    expect(endDate.getTime() - startDate.getTime()).toBe(150 * 60 * 1000);
  });

  test("data biletului se poate citi înapoi pentru calendar și memento", () => {
    expect(dateLabel("2026-12-18")).toBe("Vineri, 18 Decembrie 2026");
    expect(parseRomanianDateTime(dateLabel("2026-12-18"), "17:15").startDate).toEqual(new Date(2026, 11, 18, 17, 15));
  });

  test("zilele din program", () => {
    expect(dayLabel("2026-12-17", "2026-12-17")).toBe("Azi");
    expect(dayLabel("2026-12-18", "2026-12-17")).toBe("Mâine");
    expect(dayLabel("2026-12-19", "2026-12-17")).toBe("Sâm 19");
  });
});

describe("prețuri și plată", () => {
  test("aplicația folosește același program și aceleași prețuri ca site-ul", () => {
    expect(MOVIES_DATA).toHaveLength(14);
    expect(priceOrder({ ticketsTotal: 96, snacksTotal: 54 }).total).toBe(150);
    expect(priceOrder({ ticketsTotal: 96, snacksTotal: 54, promo: "STUDENT20" }).total).toBe(120);
    expect(priceOrder({ ticketsTotal: 96, snacksTotal: 54, tier: LOYALTY_TIERS[2] }).total).toBe(126.9);
  });

  test("coșul de la snack bar", () => {
    let cart = addToCart([], { type: "menu", id: "duo", picks: ["Cu unt", "Pepsi", "7UP"] });
    cart = addToCart(cart, { type: "menu", id: "duo", picks: ["Cu unt", "Pepsi", "7UP"] });
    cart = addToCart(cart, { type: "extra", id: "mms" });
    expect(cart).toHaveLength(2);
    expect(cartTotal(resolveCart(cart))).toBe(54 * 2 + 15);
    cart = changeQty(cart, "extra|mms", -1);
    expect(describeCart(resolveCart(cart))).toBe("Snacks: 2x Meniu Duo (popcorn mare cu unt, Pepsi mare, 7UP mare)");
  });

  test("validarea plății respinge date greșite", () => {
    const errors = validatePaymentForm({ email: "x", cardName: "", cardNumber: "12", cardExpiry: "01/20", cardCvv: "1" });
    expect(Object.keys(errors).sort()).toEqual(["cardCvv", "cardExpiry", "cardName", "cardNumber", "email"]);
  });
});
