import {
  buildTicketQrValue, createTicketId, generateOccupiedSeats, parseTicketQr, verifyTicketQr
} from "../lib/tickets";
import { planReminder } from "../lib/reminders";
import { buildFutureDates, parseRomanianDateTime } from "../lib/dates";
import { computeDiscount, computeSnacksTotal, describeSnacks } from "../lib/pricing";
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
  test("locurile ocupate sunt deterministe și nu ating locurile protejate", () => {
    const a = generateOccupiedSeats("1_IMAX_x_19:00");
    expect(a).toEqual(generateOccupiedSeats("1_IMAX_x_19:00"));
    expect(a).not.toContain("R4L6");
    expect(a).not.toContain("R4L7");
    expect(a.length).toBeGreaterThanOrEqual(10);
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

  test("buildFutureDates dă 4 zile următoare care se pot parsa înapoi", () => {
    const dates = buildFutureDates(new Date(2026, 11, 3));
    expect(dates).toHaveLength(4);
    expect(dates[0]).toBe("Vineri, 4 Decembrie 2026");
    expect(parseRomanianDateTime(dates[3], "12:00").startDate).toEqual(new Date(2026, 11, 7, 12, 0));
  });
});

describe("prețuri și plată", () => {
  test("reduceri", () => {
    expect(computeDiscount("STUDENT20", 100, 50)).toBe(30);
    expect(computeDiscount("FREEVIP2", 200, 0)).toBe(150);
    expect(computeDiscount(null, 100, 0)).toBe(0);
  });

  test("snacks", () => {
    const snacks = { popcorn: 1, nachos: 2, soda: 0 };
    expect(computeSnacksTotal(snacks)).toBe(25 + 44);
    expect(describeSnacks(snacks)).toBe("Snacks: 1x Popcorn, 2x Nachos");
  });

  test("validarea plății respinge date greșite", () => {
    const errors = validatePaymentForm({ email: "x", cardName: "", cardNumber: "12", cardExpiry: "01/20", cardCvv: "1" });
    expect(Object.keys(errors).sort()).toEqual(["cardCvv", "cardExpiry", "cardName", "cardNumber", "email"]);
  });
});
