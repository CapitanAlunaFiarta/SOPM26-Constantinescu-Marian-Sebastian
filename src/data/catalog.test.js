import { MOVIES_DATA, normalizeMovie } from "./moviesData";
import {
  AGE_RATINGS, HALLS, LOYALTY_TIERS, bestSeats, viewAngle, youtubeId, SNACK_MENUS, addDays, cinemaNow, computeDiscount, dateLabel, describeCart, hallCapacity, isIsoDate, isSeatInHall,
  isShowOpen, menuFor, menuValue, parseShowKey, pointsFor, priceOrder, resolveCart, scheduleConflicts, showFormat, showKey, tierFor
} from "./catalog";
import { parseRomanianDateTime } from "../utils/calendarUtils";

describe("programul de filme", () => {
  it("are 14 filme complete, cu id-uri unice", () => {
    expect(MOVIES_DATA).toHaveLength(14);
    expect(new Set(MOVIES_DATA.map((m) => m.id)).size).toBe(14);
    expect(Math.min(...MOVIES_DATA.map((m) => m.id))).toBeGreaterThan(8); // 1-8: filmele vechi din aplicația de telefon
    MOVIES_DATA.forEach((m) => {
      expect(m.showtimes.length, m.title).toBeGreaterThan(0);
      expect(m.poster, m.title).toMatch(/^https:\/\//);
      expect(m.duration, m.title).toBeGreaterThan(60);
      expect(AGE_RATINGS).toContain(m.age);
    });
  });

  it("nu suprapune două filme în aceeași sală", () => {
    const shows = MOVIES_DATA.flatMap((m) => m.showtimes.map((s) => ({ ...s, title: m.title, duration: m.duration })));
    expect(scheduleConflicts(shows)).toEqual([]);
    expect(scheduleConflicts([...shows, { hall: 10, time: "18:30", title: "X", duration: 90 }])).not.toEqual([]);
  });

  it("dă sălile mari orelor de vârf și filmelor populare, iar restul sălilor mici", () => {
    const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const hourDemand = (t) => (t >= "17:00" && t < "22:00" ? 2 : t >= "14:00" && t < "17:00" ? 1 : 0);
    const shows = MOVIES_DATA.flatMap((m) =>
      m.showtimes
        .filter((s) => ["large", "small"].includes(HALLS[s.hall].kind))
        .map((s) => ({
          name: `${m.title} ${s.time}`,
          hall: s.hall,
          large: HALLS[s.hall].kind === "large",
          demand: m.popularity + hourDemand(s.time),
          start: minutes(s.time),
          end: minutes(s.time) + m.duration
        }))
    );
    shows.forEach((show) => {
      if (show.demand < 5) {
        expect(show.large, show.name).toBe(false);
      } else if (!show.large) {
        const busier = shows.filter((o) => o.large && o.demand >= show.demand && o.start < show.end && show.start < o.end);
        expect(new Set(busier.map((o) => o.hall)).size, show.name).toBe(3);
      }
    });
  });

  it("lasă cel puțin 15 minute de curățenie între filme în sălile 2D și 3D", () => {
    const shows = MOVIES_DATA.flatMap((m) => m.showtimes.filter((s) => s.hall <= 7).map((s) => ({ ...s, title: m.title, duration: m.duration + 15 })));
    expect(scheduleConflicts(shows)).toEqual([]);
  });
});

describe("săli și proiecții", () => {
  it("are câte locuri pe rând trebuie în fiecare tip de sală", () => {
    const perRow = (id) => HALLS[id].layout.map((r) => r.seatCount);
    expect(perRow(10)).toEqual([23, 23, 29, 31, 32, 33, 35, 39, 39, 39, 39, 36]);
    expect(perRow(11)).toEqual([9, 10, 10, 10]);
    expect(perRow(8)).toEqual([12, 16, 16, 16, 16, 16, 16, 16, 16]);
    expect(perRow(5)).toEqual([19, 19, 12, 17, 17, 17, 17, 17, 17, 17, 19, 19, 19, 17, 21]);
    expect(perRow(1)).toEqual([14, 14, 9, 13, 13, 13, 13, 13, 16, 16, 7]);
    expect([10, 11, 8, 5, 1].map((id) => hallCapacity(HALLS[id]))).toEqual([398, 39, 140, 264, 141]);
  });

  it("nu suprapune blocurile de locuri și nu iese din lățimea sălii", () => {
    Object.values(HALLS).forEach((hall) =>
      hall.layout.forEach(({ row, blocks }) => {
        const cols = blocks.flatMap((b) => (b.wheelchair ? [b.start, b.start + 1] : b.seats.map((s) => s.col)));
        expect(new Set(cols).size, `sala ${hall.id}, rândul ${row}`).toBe(cols.length);
        expect(Math.max(...cols)).toBeLessThan(hall.cols);
      })
    );
  });

  it("acceptă doar locuri care există pe rândul lor", () => {
    expect(isSeatInHall("R12L36", HALLS[10])).toBe(true);
    expect(isSeatInHall("R12L37", HALLS[10])).toBe(false);
    expect(isSeatInHall("R13L1", HALLS[10])).toBe(false);
    expect(isSeatInHall("R1L13", HALLS[9])).toBe(false);
    expect(isSeatInHall("R0L1", HALLS[10])).toBe(false);
  });

  it("sălile mici și mari rulează și 2D, și 3D; celelalte doar formatul lor", () => {
    [1, 7].forEach((id) => ["2D", "3D"].forEach((f) => expect(showFormat(HALLS[id], f)).toBe(f)));
    expect(showFormat(HALLS[10], "2D")).toBe("IMAX");
    expect(normalizeMovie({ showtimes: [{ time: "20:30", hall: 7, format: "2D" }, { time: "11:00", hall: 7 }] }).showtimes).toEqual([
      { time: "11:00", hall: 7, format: "3D" },
      { time: "20:30", hall: 7, format: "2D" }
    ]);
  });

  it("citește înapoi cheia proiecției și o respinge pe cea greșită", () => {
    const key = showKey(1, 10, "2026-12-18", "18:00");
    expect(parseShowKey(key)).toEqual({ movieId: 1, hallId: 10, isoDate: "2026-12-18", time: "18:00" });
    expect(parseShowKey("m1_h99_2026-12-18_18:00")).toBeNull();
    expect(parseShowKey("m1_h10_2026-02-30_18:00")).toBeNull();
    expect(parseShowKey("1_IMAX_Vineri, 18 Decembrie 2026_19:00")).toBeNull();
  });
});

describe("calendar", () => {
  it("folosește ora din Brașov, iarna și vara", () => {
    expect(cinemaNow(new Date("2026-12-17T22:30:00Z"))).toEqual({ today: "2026-12-18", time: "00:30" });
    expect(cinemaNow(new Date("2026-07-01T21:30:00Z"))).toEqual({ today: "2026-07-02", time: "00:30" });
  });

  it("închide proiecțiile trecute și pe cele de peste 30 de zile", () => {
    const now = { today: "2026-12-17", time: "16:15" };
    expect(isShowOpen("2026-12-17", "16:15", now)).toBe(false);
    expect(isShowOpen("2026-12-17", "16:30", now)).toBe(true);
    expect(isShowOpen("2026-12-16", "20:00", now)).toBe(false);
    expect(isShowOpen("2027-01-16", "11:00", now)).toBe(true);
    expect(isShowOpen("2027-01-17", "11:00", now)).toBe(false);
  });

  it("scrie data în forma pe care o înțeleg biletele și calendarul", () => {
    expect(dateLabel("2026-12-18")).toBe("Vineri, 18 Decembrie 2026");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(isIsoDate("2026-13-01")).toBe(false);
    const { startDate } = parseRomanianDateTime(dateLabel("2026-12-18"), "18:00");
    expect([startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), startDate.getHours()]).toEqual([2026, 11, 18, 18]);
  });
});

describe("snack bar", () => {
  it("calculează prețurile și respinge ce nu este în ofertă", () => {
    const lines = resolveCart([
      { type: "popcorn", size: "Mare", option: "Cu brânză", qty: 2 },
      { type: "nachos", size: "Mic", option: "Salsa", qty: 1 },
      { type: "menu", id: "duo", picks: ["Sărat", "Pepsi", "Pepsi"], qty: 1 }
    ]);
    expect(lines.map((l) => l.price * l.qty)).toEqual([56, 22, 54]);
    expect(lines.map((l) => l.name)).toEqual([
      "Popcorn mare cu brânză", "Nachos mic cu sos salsa", "Meniu Duo (popcorn mare sărat, 2x Pepsi mare)"
    ]);
    expect(resolveCart([{ type: "popcorn", size: "constructor", option: "Sărat", qty: 1 }])).toBeNull();
    expect(resolveCart([{ type: "constructor", size: "Mare", option: "Sărat", qty: 1 }])).toBeNull();
    expect(resolveCart([{ type: "menu", id: "duo", picks: ["Sărat", "Pepsi"], qty: 1 }])).toBeNull();
    expect(resolveCart([{ type: "menu", id: "duo", picks: ["Pepsi", "Pepsi", "Pepsi"], qty: 1 }])).toBeNull();
    expect(resolveCart([{ type: "extra", id: "mms", qty: 0 }])).toBeNull();
    expect(resolveCart([{ type: "extra", id: "mms", qty: 1.5 }])).toBeNull();
    expect(resolveCart("pepsi")).toBeNull();
  });

  it("are meniuri mereu mai ieftine decât produsele luate separat", () => {
    SNACK_MENUS.forEach((m) => expect(menuValue(m), m.name).toBeGreaterThan(m.price));
    expect([1, 2, 3, 4, 8].map((n) => menuFor(n).id)).toEqual(["solo", "duo", "familie", "familie", "familie"]);
  });

  it("trece refill-ul pe bilet doar la sucul mare, inclusiv din meniuri", () => {
    const drink = (size) => resolveCart([{ type: "drink", size, option: "Pepsi", qty: 1 }]);
    const menu = resolveCart([{ type: "menu", id: "solo", picks: ["Sărat", "Lipton piersică"], qty: 1 }]);
    expect(describeCart(drink("Mare"), true)).toMatch(/Refill gratuit inclus/);
    expect(describeCart(menu, true)).toMatch(/Refill gratuit inclus/);
    expect(describeCart(drink("Mare"), false)).not.toMatch(/Refill/);
    expect(describeCart(drink("Mic"), true)).not.toMatch(/Refill/);
    expect(describeCart([])).toBe("Fără snacks-uri");
  });
});

describe("reduceri și puncte", () => {
  it("dă un punct la fiecare leu și schimbă nivelul exact la 300 și 800", () => {
    expect([0, 299, 300, 799, 800].map((p) => tierFor(p).level)).toEqual([1, 1, 2, 2, 3]);
    expect([0, 0.99, 1, 96.5, -5].map(pointsFor)).toEqual([0, 0, 1, 96, 0]);
  });

  it("fiecare nivel păstrează avantajele și adaugă ceva nou", () => {
    LOYALTY_TIERS.slice(1).forEach((t, i) => {
      const before = LOYALTY_TIERS[i];
      expect(before.nextAt).toBe(t.minPoints);
      expect(t.snackPercent).toBeGreaterThan(before.snackPercent);
      expect(t.ticketPercent).toBeGreaterThanOrEqual(before.ticketPercent);
      expect(Number(t.freeRefill)).toBeGreaterThanOrEqual(Number(before.freeRefill));
    });
  });

  it("aplică 20% pe total și plafonează FREEVIP2 la 150 RON", () => {
    expect(computeDiscount("STUDENT20", 100, 50)).toBe(30);
    expect(computeDiscount("FREEVIP2", 400, 0)).toBe(150);
    expect(computeDiscount("FREEVIP2", 90, 0)).toBe(90);
    expect(computeDiscount("", 100, 0)).toBe(0);
  });

  it("calculează cardul, apoi roata, fără să cumuleze roata cu un cod", () => {
    const order = { ticketsTotal: 96, snacksTotal: 54, tier: LOYALTY_TIERS[0], wheelPercent: 10 };
    expect(priceOrder(order)).toMatchObject({ ticketDiscount: 0, snackDiscount: 5.4, wheelDiscount: 14.46, total: 130.14, points: 130 });
    expect(priceOrder({ ...order, promo: "STUDENT20" })).toMatchObject({ wheelDiscount: 0, promoDiscount: 28.92, total: 115.68 });
    expect(priceOrder({ ...order, tier: LOYALTY_TIERS[2], wheelPercent: 0 })).toMatchObject({ ticketDiscount: 9.6, snackDiscount: 13.5, total: 126.9 });
    expect(priceOrder({ ticketsTotal: 48, snacksTotal: 0, promo: "FREEVIP2" }).total).toBe(0);
  });
});

describe("locurile ideale (AI) și unghiul de vizionare", () => {
  it("alege două locuri alăturate, pe mijloc, la două treimi din sala IMAX", () => {
    const seats = bestSeats(HALLS[10], [], 2);
    expect(seats).toHaveLength(2);
    const [r1, l1] = seats[0].match(/\d+/g).map(Number);
    const [r2, l2] = seats[1].match(/\d+/g).map(Number);
    expect(r1).toBe(r2);
    expect(l2).toBe(l1 + 1);
    expect(r1).toBeGreaterThanOrEqual(7);
    expect(r1).toBeLessThanOrEqual(9);
    expect(Math.abs(viewAngle(HALLS[10], seats[0]).side)).toBeLessThanOrEqual(3);
  });

  it("ocolește locurile ocupate și nu alege spațiul pentru fotoliu rulant", () => {
    const first = bestSeats(HALLS[11], [], 3);
    const next = bestSeats(HALLS[11], first, 3);
    expect(next.some((id) => first.includes(id))).toBe(false);
    const all = HALLS[11].layout.flatMap(({ row, blocks }) => blocks.flatMap((b) => b.seats.map((s) => `R${row}L${s.number}`)));
    expect(bestSeats(HALLS[11], all.filter((id) => id !== "R1L6"), 1)).toBeNull();
    expect(bestSeats(HALLS[11], all, 2)).toBeNull();
  });

  it("păstrează locurile din același bloc la 4DX", () => {
    const seats = bestSeats(HALLS[8], [], 4);
    const blockOf = (id) => {
      const [row, number] = id.match(/\d+/g).map(Number);
      return HALLS[8].layout[row - 1].blocks.findIndex((b) => b.seats.some((s) => s.number === number));
    };
    expect(new Set(seats.map(blockOf)).size).toBe(1);
  });

  it("arată ecranul spre stânga de pe locurile din dreapta și mai mic din spate", () => {
    const hall = HALLS[6];
    const right = viewAngle(hall, "R5L17");
    const left = viewAngle(hall, "R5L1");
    expect(right.side).toBeLessThan(0);
    expect(left.side).toBeGreaterThan(0);
    expect(viewAngle(hall, "R1L9").field).toBeGreaterThan(viewAngle(hall, "R14L9").field);
    expect(viewAngle(hall, "R3L1").distance).toBe(8); // culoarul lat de două rânduri dinaintea rândului 3
    expect(viewAngle(hall, "R99L1")).toBeNull();
  });
});

describe("trailere YouTube", () => {
  it("recunoaște ID-ul din orice fel de link YouTube", () => {
    expect(youtubeId("NdvqHc56lE0")).toBe("NdvqHc56lE0");
    expect(youtubeId("https://www.youtube.com/watch?v=NdvqHc56lE0&t=10s")).toBe("NdvqHc56lE0");
    expect(youtubeId("https://www.youtube.com/watch?feature=share&v=lK-Eqbv7-CY")).toBe("lK-Eqbv7-CY");
    expect(youtubeId("https://youtu.be/NdvqHc56lE0")).toBe("NdvqHc56lE0");
    expect(youtubeId("https://www.youtube.com/embed/NdvqHc56lE0")).toBe("NdvqHc56lE0");
    expect(youtubeId("/dune.mp4")).toBe("");
    expect(youtubeId(null)).toBe("");
  });

  it("fiecare film din program are trailer", () => {
    MOVIES_DATA.forEach((m) => expect(youtubeId(m.trailer), m.title).toHaveLength(11));
  });
});
