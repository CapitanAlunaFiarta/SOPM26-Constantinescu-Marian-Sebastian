import { evaluateScan } from "../lib/scan";
import { buildTicketQrValue } from "../lib/tickets";

jest.mock("expo-notifications", () => ({}));

const SIG = "0123456789abcdef01234567";
const fields = {
  id: "NIII7-SERVERTEST", film: "Interstellar", data: "Vineri, 4 Decembrie 2026",
  ora: "12:00", locuri: "R4L6, R4L7", format: "IMAX"
};
const ticket = {
  id: fields.id, movieTitle: fields.film, format: fields.format, date: fields.data,
  time: fields.ora, seats: fields.locuri, snacksText: "", price: 120, createdAt: "x", usedAt: null
};
const qr = buildTicketQrValue(fields, SIG);

function mockServer(handler) {
  global.fetch = jest.fn(async (url, opts) => {
    const out = handler(String(url), opts);
    return { ok: out.status >= 200 && out.status < 300, status: out.status, json: async () => out.body };
  });
}

afterEach(() => {
  delete global.fetch;
});

test("bilet nou, nefolosit: VALID", async () => {
  mockServer(() => ({ status: 200, body: { valid: true, reason: "ok", used: false, ticket } }));
  const r = await evaluateScan(qr, { staffPin: "" });
  expect(r.verdict).toBe("valid");
  expect(r.fields.film).toBe("Interstellar");
  expect(global.fetch.mock.calls[0][0]).toContain(`/validate?id=${fields.id}&sig=${SIG}`);
});

test("bilet deja folosit", async () => {
  mockServer(() => ({ status: 200, body: { valid: true, reason: "ok", used: true, ticket: { ...ticket, usedAt: "2026-12-04T10:00:00Z" } } }));
  expect((await evaluateScan(qr, { staffPin: "" })).verdict).toBe("used");
});

test("semnătură greșită sau bilet necunoscut: INVALID", async () => {
  mockServer(() => ({ status: 200, body: { valid: false, reason: "tampered" } }));
  const r = await evaluateScan(qr, { staffPin: "" });
  expect(r.verdict).toBe("invalid");
  expect(r.detail).toMatch(/modificat/);
});

test("fără internet", async () => {
  global.fetch = jest.fn(async () => {
    throw new Error("offline");
  });
  expect((await evaluateScan(qr, { staffPin: "" })).verdict).toBe("offline");
});

test("mod personal: prima scanare acceptă intrarea, a doua e respinsă", async () => {
  let used = false;
  mockServer((url, opts) => {
    expect(url).toContain("/checkin");
    expect(opts.headers["x-staff-pin"]).toBe("123456");
    if (!used) {
      used = true;
      return { status: 200, body: { result: "ok", usedAt: "2026-12-04T10:00:00Z", ticket } };
    }
    return { status: 200, body: { result: "already_used", usedAt: "2026-12-04T10:00:00Z", ticket } };
  });
  expect((await evaluateScan(qr, { staffPin: "123456" })).verdict).toBe("entered");
  expect((await evaluateScan(qr, { staffPin: "123456" })).verdict).toBe("used");
});

test("mod personal: PIN greșit și blocare după prea multe încercări", async () => {
  mockServer(() => ({ status: 401, body: { error: "bad_pin" } }));
  expect((await evaluateScan(qr, { staffPin: "000000" })).detail).toMatch(/PIN/);
  mockServer(() => ({ status: 429, body: { error: "too_many_attempts" } }));
  expect((await evaluateScan(qr, { staffPin: "000000" })).detail).toMatch(/Prea multe/);
});

test("bilet vechi cu sumă de control locală se verifică fără server", async () => {
  global.fetch = jest.fn();
  const legacy = buildTicketQrValue(fields);
  expect((await evaluateScan(legacy, { staffPin: "" })).verdict).toBe("valid");
  expect((await evaluateScan(legacy.replace("R4L6", "R1L1"), { staffPin: "" })).verdict).toBe("invalid");
  expect((await evaluateScan("https://example.com", { staffPin: "" })).verdict).toBe("invalid");
  expect(global.fetch).not.toHaveBeenCalled();
});
