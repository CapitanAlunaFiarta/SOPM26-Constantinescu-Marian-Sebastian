import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppProvider } from "../context/AppContext";
import { buildTicketQrValue } from "../lib/tickets";
import { addTicketToCalendar } from "../lib/calendar";
import { saveViewToGallery } from "../lib/gallery";
import { scheduleTicketReminder, sendTestNotification } from "../lib/reminders";
import ScannerScreen from "../app/(tabs)/scanner";
import TicketScreen from "../app/bilet/[id]";
import MyTicketsScreen from "../app/(tabs)/bilete";
import MovieScreen from "../app/film/[id]";
import AccountScreen from "../app/(tabs)/cont";
import ProgramScreen from "../app/(tabs)/index";
import * as WebBrowser from "expo-web-browser";
jest.mock("expo-web-browser", () => ({ openAuthSessionAsync: jest.fn(), openBrowserAsync: jest.fn() }));
jest.mock("expo-linking", () => ({ createURL: (p) => `exp://test/--/${p}` }));

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);
jest.mock("react-native-qrcode-svg", () => "QRCode");
jest.mock("expo-notifications", () => ({}));
jest.mock("expo-router", () => {
  const React = require("react");
  return {
    useLocalSearchParams: () => ({ id: global.__routeId }),
    useRouter: () => global.__router,
    useFocusEffect: (cb) => React.useEffect(cb, [cb])
  };
});
jest.mock("expo-camera", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
    CameraView: (props) => {
      global.__cameraProps = props;
      return React.createElement(View, { testID: "camera" });
    }
  };
});
jest.mock("../lib/calendar", () => ({ addTicketToCalendar: jest.fn() }));
jest.mock("../lib/gallery", () => ({ saveViewToGallery: jest.fn() }));
jest.mock("../lib/reminders", () => ({
  scheduleTicketReminder: jest.fn(async () => ({ status: "scheduled", id: "n1", at: "2026-12-04T16:00:00.000Z" })),
  sendTestNotification: jest.fn(),
  cancelTicketReminder: jest.fn()
}));

const fields = {
  id: "NIII7-TEST-AAAAA",
  film: "Inception",
  data: "Vineri, 4 Decembrie 2026",
  ora: "19:00",
  locuri: "R2L3, R2L4",
  format: "4DX"
};
const ticket = {
  id: fields.id,
  movieTitle: fields.film,
  format: fields.format,
  date: fields.data,
  time: fields.ora,
  seats: fields.locuri,
  snacksText: "Fără snacks-uri",
  qrValue: buildTicketQrValue(fields),
  price: 110,
  email: "a@b.ro",
  createdAt: "2026-12-03T08:00:00.000Z",
  reminder: { status: "scheduled", id: "n1", at: "2026-12-04T16:00:00.000Z" }
};

const ONLY_DATE = ["hrtime", "nextTick", "performance", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame",
  "requestIdleCallback", "cancelIdleCallback", "setImmediate", "clearImmediate", "setInterval", "clearInterval", "setTimeout", "clearTimeout"];

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ONLY_DATE });
  jest.setSystemTime(new Date("2026-12-17T08:00:00Z"));
  await AsyncStorage.clear();
  await AsyncStorage.setItem("cinema_tickets", JSON.stringify([ticket]));
  jest.clearAllMocks();
  global.__routeId = "NIII7-TEST-AAAAA";
  global.__router = { push: jest.fn(), replace: jest.fn() };
  global.fetch = jest.fn(async () => {
    throw new Error("offline");
  });
});

afterEach(() => jest.useRealTimers());

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

const SERVER_SIG = "0123456789abcdef01234567";
const serverTicket = {
  id: "NIII7-SERVERTEST",
  movieTitle: "Interstellar",
  format: "IMAX",
  date: "Vineri, 4 Decembrie 2026",
  time: "12:00",
  seats: "R4L6, R4L7",
  snacksText: "Fără snacks-uri",
  price: 120,
  createdAt: "2026-12-03T08:00:00.000Z",
  usedAt: null
};

async function renderInApp(ui) {
  await render(<AppProvider>{ui}</AppProvider>);
}

test("scannerul arată BILET VALID pentru un cod autentic", async () => {
  await renderInApp(<ScannerScreen />);
  await screen.findByTestId("camera");
  global.__cameraProps.onBarcodeScanned({ data: ticket.qrValue });
  expect(await screen.findByText("✅ BILET VALID")).toBeTruthy();
  expect(screen.getByText("Inception")).toBeTruthy();
});

test("scannerul respinge un cod modificat", async () => {
  await renderInApp(<ScannerScreen />);
  await screen.findByTestId("camera");
  global.__cameraProps.onBarcodeScanned({ data: ticket.qrValue.replace("R2L3", "R1L1") });
  expect(await screen.findByText("❌ BILET INVALID")).toBeTruthy();
});

test("ecranul biletului adaugă în calendar, salvează în galerie și testează notificarea", async () => {
  addTicketToCalendar.mockResolvedValue({ status: "added", eventId: "e1" });
  saveViewToGallery.mockResolvedValue({ status: "saved" });
  sendTestNotification.mockResolvedValue({ status: "scheduled" });
  await renderInApp(<TicketScreen />);

  await fireEvent.press(await screen.findByTestId("add-calendar"));
  await waitFor(() => expect(addTicketToCalendar).toHaveBeenCalledWith(expect.objectContaining({ id: fields.id })));
  expect(await screen.findByText(/adăugat în calendar, cu alarmă/)).toBeTruthy();
  expect(screen.getByText("Adăugat în calendar ✓")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("save-gallery"));
  await waitFor(() => expect(saveViewToGallery).toHaveBeenCalledTimes(1));
  expect(await screen.findByText("Biletul a fost salvat în galerie.")).toBeTruthy();

  await fireEvent.press(screen.getByText("Trimite o notificare de test (5 s)"));
  expect(await screen.findByText(/ajunge în 5 secunde/)).toBeTruthy();
  expect(screen.getByText(/Notificare programată pe/)).toBeTruthy();
});

test("când galeria refuză permisiunea, utilizatorul vede mesajul", async () => {
  saveViewToGallery.mockResolvedValue({ status: "denied" });
  await renderInApp(<TicketScreen />);
  await fireEvent.press(await screen.findByTestId("save-gallery"));
  expect(await screen.findByText(/Fără permisiune pentru galerie/)).toBeTruthy();
});

const IMAX_KEY = "m11_h10_2026-12-17_17:15";

async function openImax() {
  global.__routeId = "11";
  await renderInApp(<MovieScreen />);
  await fireEvent.press(await screen.findByTestId("show-17:15-10"));
}

async function toPayment(seats = ["R7L19", "R7L20"]) {
  for (const id of seats) await fireEvent.press(screen.getByTestId(`seat-${id}`));
  await fireEvent.press(screen.getByTestId("go-snacks"));
  await fireEvent.press(screen.getByTestId("go-pay"));
}

async function fillCardAndPay() {
  await fireEvent.changeText(await screen.findByTestId("pay-email"), "student@unitbv.ro");
  await fireEvent.changeText(screen.getByTestId("pay-cardName"), "Ion Popescu");
  await fireEvent.changeText(screen.getByTestId("pay-cardNumber"), "4242424242424242");
  await fireEvent.changeText(screen.getByTestId("pay-cardExpiry"), "1299");
  await fireEvent.changeText(screen.getByTestId("pay-cardCvv"), "123");
  await fireEvent.press(screen.getByTestId("pay-submit"));
}

const holdOk = () => jsonResponse(201, { holdId: "H-1", expiresAt: new Date(Date.now() + 300000).toISOString() });

test("rezervarea în sala IMAX creează biletul, îl salvează și programează memento-ul", async () => {
  await openImax();
  expect(screen.getByText("Sala 10 · IMAX")).toBeTruthy();
  await toPayment();
  await fillCardAndPay();

  await waitFor(() => expect(global.__router.replace).toHaveBeenCalled(), { timeout: 4000 });
  expect(global.__router.replace.mock.calls[0][0]).toMatch(/^\/bilet\/NIII7-/);
  await waitFor(() => expect(scheduleTicketReminder).toHaveBeenCalledTimes(1));
  const created = scheduleTicketReminder.mock.calls[0][0];
  expect(created).toMatchObject({
    movieTitle: "Dune: Part Three", format: "IMAX", hall: 10, date: "Joi, 17 Decembrie 2026", time: "17:15",
    seats: "R7L19, R7L20", price: 96, email: "student@unitbv.ro", synced: false
  });
  expect(created.qrValue).toContain("sig=");
  await waitFor(async () => {
    const slots = JSON.parse(await AsyncStorage.getItem("cinema_occupied_slots"));
    expect(slots[IMAX_KEY]).toEqual(expect.arrayContaining(["R7L19", "R7L20"]));
  });
});

test("plata cu date invalide nu creează bilet", async () => {
  await openImax();
  await toPayment(["R7L19"]);
  await fireEvent.press(await screen.findByTestId("pay-submit"));
  expect(await screen.findByText("Introdu o adresă de email validă.")).toBeTruthy();
  expect(global.__router.replace).not.toHaveBeenCalled();
});

test("cumpărarea cu server trimite proiecția, coșul și totalul, și folosește semnătura serverului", async () => {
  global.fetch = jest.fn(async (url) => {
    if (String(url).includes("/slot")) return jsonResponse(200, { seats: [] });
    if (String(url).endsWith("/holds")) return holdOk();
    if (String(url).endsWith("/tickets")) return jsonResponse(201, { ticket: { ...serverTicket, hall: 10, sig: SERVER_SIG } });
    throw new Error("unexpected");
  });
  await openImax();
  await fireEvent.press(screen.getByTestId("seat-R7L19"));
  await fireEvent.press(screen.getByTestId("seat-R7L20"));
  await fireEvent.press(screen.getByTestId("go-snacks"));
  await fireEvent.press(screen.getByTestId("add-menu-duo"));
  expect(screen.getByTestId("subtotal").props.children.join("")).toBe("150 RON");
  await fireEvent.press(screen.getByTestId("go-pay"));
  await fillCardAndPay();

  await waitFor(() => expect(global.__router.replace).toHaveBeenCalledWith("/bilet/NIII7-SERVERTEST"), { timeout: 4000 });
  const post = global.fetch.mock.calls.find(([u]) => String(u).endsWith("/tickets"));
  expect(JSON.parse(post[1].body)).toMatchObject({
    slotKey: IMAX_KEY, seats: ["R7L19", "R7L20"], email: "student@unitbv.ro", holdId: "H-1", expectedTotal: 150,
    cart: [{ type: "menu", id: "duo", qty: 1 }]
  });
  await waitFor(() => expect(scheduleTicketReminder).toHaveBeenCalledTimes(1));
  const created = scheduleTicketReminder.mock.calls[0][0];
  expect(created.qrValue).toContain(`sig=${SERVER_SIG}`);
  expect(created.synced).toBe(true);
});

test("locurile luate între timp pe server blochează comanda", async () => {
  global.fetch = jest.fn(async (url, opts) => {
    if (String(url).includes("/slot")) return jsonResponse(200, { seats: [] });
    if (String(url).endsWith("/holds")) return holdOk();
    if (String(url).endsWith("/tickets")) return jsonResponse(409, { error: "seats_taken", seats: ["R7L20"] });
    if (opts?.method === "DELETE") return jsonResponse(204, {});
    throw new Error("unexpected");
  });
  await openImax();
  await toPayment();
  await fillCardAndPay();
  expect(await screen.findByText(/Locurile R7L20 au fost luate între timp/, {}, { timeout: 4000 })).toBeTruthy();
  expect(global.__router.replace).not.toHaveBeenCalled();
  expect(scheduleTicketReminder).not.toHaveBeenCalled();
});

test("locurile ocupate pe server apar blocate pe hartă", async () => {
  global.fetch = jest.fn(async () => jsonResponse(200, { seats: ["R7L19"] }));
  await openImax();
  await waitFor(() => expect(screen.getByTestId("seat-R7L19").props.accessibilityState.disabled).toBe(true));
});

test("locurile rezervate de altcineva nu deschid plata, iar rezervarea arată cronometrul", async () => {
  let holdCalls = 0;
  global.fetch = jest.fn(async (url) => {
    if (String(url).includes("/slot")) return jsonResponse(200, { seats: [] });
    if (String(url).endsWith("/holds")) {
      holdCalls += 1;
      return holdCalls === 1 ? jsonResponse(409, { error: "seats_taken", seats: ["R7L20"] }) : holdOk();
    }
    throw new Error("unexpected");
  });
  await openImax();
  await toPayment();
  expect(await screen.findByText(/R7L20 tocmai au fost rezervate de altcineva/)).toBeTruthy();
  expect(screen.queryByTestId("pay-email")).toBeNull();

  await fireEvent.press(screen.getByTestId("go-snacks"));
  await fireEvent.press(screen.getByTestId("go-pay"));
  expect(await screen.findByText(/rezervate pentru tine încă [45]:\d\d/)).toBeTruthy();
});

test("AI-ul alege două locuri libere alăturate și arată unghiul de vizionare", async () => {
  await openImax();
  expect(screen.getByText(/Alege un loc ca să vezi cum se vede ecranul/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId("ai-seats"));
  const picked = screen.getAllByRole("button").filter((b) => /^seat-/.test(b.props.testID) && b.props.accessibilityState?.selected);
  expect(picked).toHaveLength(2);
  expect(screen.getByText(/AI-ul a ales R\d+L\d+, R\d+L\d+/)).toBeTruthy();
  expect(screen.getByText(/îți ocupă \d+° din privire/)).toBeTruthy();

  await fireEvent.press(screen.getByTestId("seat-R12L3"));
  expect(screen.getByText(/rândul 12, locul 3: .* spre dreapta/)).toBeTruthy();
});

test("trailerul filmului se deschide pe YouTube", async () => {
  await openImax();
  await fireEvent.press(screen.getByTestId("trailer"));
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith("https://www.youtube.com/watch?v=NdvqHc56lE0");
});

test("cardul de membru arată nivelul din cont", async () => {
  const session = { accessToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3600000, user: { id: "u1", email: "csebi63@gmail.com", isAdmin: true } };
  await AsyncStorage.setItem("cinema_session", JSON.stringify(session));
  global.fetch = jest.fn(async (url) => {
    if (String(url).endsWith("/me/loyalty")) return jsonResponse(200, { name: "Sebi", points: 800 });
    if (String(url).endsWith("/me/tickets")) return jsonResponse(200, { tickets: [] });
    return jsonResponse(404, {});
  });
  await renderInApp(<AccountScreen />);
  await waitFor(() => expect(screen.getByTestId("member-level").props.children.join("")).toBe("Nivel 3"));
  expect(screen.getByText(/Ai atins cel mai înalt nivel/)).toBeTruthy();
  expect(screen.getByText("Sebi")).toBeTruthy();
});

test("programul arată filmele zilei, iar roata dă reducerea aleasă de server", async () => {
  global.fetch = jest.fn(async (url) => {
    if (String(url).endsWith("/wheel/spin")) return jsonResponse(200, { id: "W-1", day: "2026-12-17", percent: 10, used: false, already: false });
    return jsonResponse(404, {});
  });
  await renderInApp(<ProgramScreen />);
  expect(await screen.findByText("Dune: Part Three")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("open-wheel"));
  await fireEvent.press(screen.getByTestId("spin"));
  expect(await screen.findByText("Ai câștigat 10% reducere", {}, { timeout: 6000 })).toBeTruthy();
  await waitFor(async () => expect(JSON.parse(await AsyncStorage.getItem("cinema_wheel"))).toMatchObject({ id: "W-1", percent: 10 }));
});

test("un bilet cumpărat pe alt dispozitiv se adaugă după cod", async () => {
  global.fetch = jest.fn(async (url) => {
    if (String(url).includes("/tickets/NIII7-SERVERTEST")) return jsonResponse(200, { ticket: { ...serverTicket, sig: SERVER_SIG } });
    return jsonResponse(404, { error: "not_found" });
  });
  await renderInApp(<MyTicketsScreen />);
  await fireEvent.changeText(await screen.findByTestId("import-code"), " niii7-servertest ");
  await fireEvent.press(screen.getByTestId("import-submit"));
  expect(await screen.findByText("Biletul a fost adăugat.")).toBeTruthy();
  await waitFor(async () => {
    const stored = JSON.parse(await AsyncStorage.getItem("cinema_tickets"));
    expect(stored.map((t) => t.id)).toContain("NIII7-SERVERTEST");
  });

  await fireEvent.changeText(screen.getByTestId("import-code"), "NIII7-NOPE");
  await fireEvent.press(screen.getByTestId("import-submit"));
  expect(await screen.findByText("Nu există niciun bilet cu acest cod.")).toBeTruthy();
});

test("contul: autentificarea salvează sesiunea și aduce biletele din cont", async () => {
  const session = {
    accessToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3600000,
    user: { id: "u1", email: "ana@unitbv.ro", isAdmin: false }
  };
  global.fetch = jest.fn(async (url, opts) => {
    if (String(url).endsWith("/auth/login")) return jsonResponse(200, { session });
    if (String(url).endsWith("/me/tickets")) {
      expect(opts.headers.Authorization).toBe("Bearer tok");
      return jsonResponse(200, { tickets: [{ ...serverTicket, sig: SERVER_SIG }] });
    }
    throw new Error("unexpected");
  });
  await renderInApp(<AccountScreen />);
  await fireEvent.changeText(await screen.findByTestId("auth-email"), "ana@unitbv.ro");
  await fireEvent.changeText(screen.getByTestId("auth-password"), "parola123");
  await fireEvent.press(screen.getByTestId("auth-submit"));

  expect(await screen.findByTestId("account-email")).toBeTruthy();
  await waitFor(async () => {
    const stored = JSON.parse(await AsyncStorage.getItem("cinema_tickets"));
    expect(stored.map((t) => t.id)).toContain("NIII7-SERVERTEST");
    expect(JSON.parse(await AsyncStorage.getItem("cinema_session")).user.email).toBe("ana@unitbv.ro");
  });
});

test("contul: parola greșită afișează eroarea", async () => {
  global.fetch = jest.fn(async () => jsonResponse(401, { error: "bad_credentials" }));
  await renderInApp(<AccountScreen />);
  await fireEvent.changeText(await screen.findByTestId("auth-email"), "ana@unitbv.ro");
  await fireEvent.changeText(screen.getByTestId("auth-password"), "gresit");
  await fireEvent.press(screen.getByTestId("auth-submit"));
  expect(await screen.findByText("Email sau parolă greșită.")).toBeTruthy();
});
