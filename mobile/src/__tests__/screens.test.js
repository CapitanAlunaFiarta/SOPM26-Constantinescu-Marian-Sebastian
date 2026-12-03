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
import MovieScreen from "../app/film/[id]";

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

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem("cinema_tickets", JSON.stringify([ticket]));
  jest.clearAllMocks();
  global.__routeId = "NIII7-TEST-AAAAA";
  global.__router = { push: jest.fn(), replace: jest.fn() };
});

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

test("rezervarea completă creează biletul, îl salvează și programează memento-ul", async () => {
  global.__routeId = "2";
  await renderInApp(<MovieScreen />);

  await fireEvent.press(await screen.findByTestId("seat-R4L6"));
  await fireEvent.press(screen.getByTestId("seat-R4L7"));
  await fireEvent.press(screen.getByTestId("go-pay"));

  await fireEvent.changeText(screen.getByTestId("pay-email"), "student@unitbv.ro");
  await fireEvent.changeText(screen.getByTestId("pay-cardName"), "Ion Popescu");
  await fireEvent.changeText(screen.getByTestId("pay-cardNumber"), "4242424242424242");
  await fireEvent.changeText(screen.getByTestId("pay-cardExpiry"), "1299");
  await fireEvent.changeText(screen.getByTestId("pay-cardCvv"), "123");
  await fireEvent.press(screen.getByTestId("pay-submit"));

  await waitFor(() => expect(global.__router.replace).toHaveBeenCalled(), { timeout: 4000 });
  const target = global.__router.replace.mock.calls[0][0];
  expect(target).toMatch(/^\/bilet\/NIII7-/);
  await waitFor(() => expect(scheduleTicketReminder).toHaveBeenCalledTimes(1));
  const created = scheduleTicketReminder.mock.calls[0][0];
  expect(created).toMatchObject({ movieTitle: "Interstellar", seats: "R4L6, R4L7", email: "student@unitbv.ro" });
  expect(created.qrValue).toContain("sig=");
  await waitFor(async () => {
    const stored = JSON.parse(await AsyncStorage.getItem("cinema_tickets"));
    expect(stored.map((t) => t.id)).toContain(created.id);
    const slots = JSON.parse(await AsyncStorage.getItem("cinema_occupied_slots"));
    expect(Object.values(slots).flat()).toEqual(expect.arrayContaining(["R4L6", "R4L7"]));
  });
});

test("plata cu date invalide nu creează bilet", async () => {
  global.__routeId = "2";
  await renderInApp(<MovieScreen />);
  await fireEvent.press(await screen.findByTestId("seat-R4L6"));
  await fireEvent.press(screen.getByTestId("go-pay"));
  await fireEvent.press(screen.getByTestId("pay-submit"));
  expect(await screen.findByText("Introdu o adresă de email validă.")).toBeTruthy();
  expect(global.__router.replace).not.toHaveBeenCalled();
});
