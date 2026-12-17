import React from "react";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Routes, Route } from "react-router-dom";
import { vi } from "vitest";
import MovieDetailPage from "./MovieDetailPage";
import { renderWithProviders } from "../test/renderWithProviders";
import { freezeDate, goToPayment, payFor, pickSeats, signIn } from "../test/booking";

const SIG = "0123456789abcdef01234567";
const SLOT = "m11_h10_2026-12-17_17:15";

vi.mock("../services/backend", () => ({
  BACKEND_URL: "https://api.test",
  fetchSlotSeats: vi.fn(async () => ["R1L1"]),
  createRemoteTicket: vi.fn(),
  createHold: vi.fn(),
  releaseHold: vi.fn(),
  startCheckout: vi.fn(),
  fetchProgram: vi.fn(async () => null),
  fetchConfig: vi.fn(),
  fetchMyTickets: vi.fn(async () => null),
  fetchLoyalty: vi.fn(async () => null),
  spinWheelRemote: vi.fn(),
  authRequest: vi.fn(),
  refreshSession: vi.fn()
}));

import { createHold, createRemoteTicket, fetchConfig, fetchLoyalty, fetchSlotSeats, releaseHold } from "../services/backend";

async function openFilm() {
  const view = renderWithProviders(
    <Routes>
      <Route path="/film/:id" element={<MovieDetailPage />} />
    </Routes>,
    { route: "/film/11?ora=17:15&sala=10" }
  );
  await act(async () => {});
  return view;
}

describe("rezervare cu server", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    freezeDate();
    createRemoteTicket.mockReset();
    createHold.mockResolvedValue({ status: "ok", holdId: "H-1", expiresAt: Date.now() + 300000 });
    fetchConfig.mockResolvedValue({ stripe: false, api: 2, reachable: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("marchează pe hartă locurile ocupate de pe server", async () => {
    await openFilm();
    expect(await screen.findByRole("button", { name: /Loc R1L1 .* ocupat$/ })).toBeDisabled();
    expect(fetchSlotSeats).toHaveBeenCalledWith(SLOT);
  });

  it("trimite comanda și folosește id-ul și semnătura emise de server în QR", async () => {
    createRemoteTicket.mockImplementation(async (payload) => ({
      status: "created",
      ticket: { id: "NIII7-SERVERTEST", seats: payload.seats.join(", "), sig: SIG, price: 96, points: 0 }
    }));
    const user = userEvent.setup();
    await openFilm();
    await payFor(user);

    const success = await screen.findByRole("dialog", { name: /Bilet emis cu succes/i }, { timeout: 4000 });
    expect(within(success).getByTestId("ticket-code")).toHaveTextContent("NIII7-SERVERTEST");
    const qr = within(success).getByAltText(/Cod QR/i).getAttribute("src");
    expect(decodeURIComponent(qr)).toContain(`sig=${SIG}`);
    expect(createRemoteTicket.mock.calls[0][0]).toMatchObject({
      slotKey: SLOT, seats: ["R7L19", "R7L20"], cart: [], email: "sebi@unitbv.ro", holdId: "H-1", expectedTotal: 96
    });
  });

  it("nu emite bilet dacă serverul spune că locurile sunt luate", async () => {
    createRemoteTicket.mockResolvedValue({ status: "conflict", seats: ["R7L19"] });
    const user = userEvent.setup();
    await openFilm();
    await payFor(user);

    expect(await screen.findByText(/Locurile R7L19 au fost luate între timp/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: /Bilet emis cu succes/i })).toBeNull();
    expect(JSON.parse(localStorage.getItem("cinema_tickets"))).toHaveLength(0);
    expect(screen.getAllByRole("button", { name: /selectat$/ })).toHaveLength(1);
  });

  it("rămâne la plată și explică dacă prețul s-a schimbat", async () => {
    createRemoteTicket.mockResolvedValue({ status: "price_changed" });
    const user = userEvent.setup();
    await openFilm();
    await payFor(user);
    expect(await screen.findByRole("alert", {}, { timeout: 4000 })).toHaveTextContent(/Reducerea cardului tău s-a schimbat/);
  });

  it("nu deschide plata dacă locurile sunt rezervate de altcineva și arată cronometrul altfel", async () => {
    createHold.mockResolvedValueOnce({ status: "conflict", seats: ["R7L19"] });
    const user = userEvent.setup();
    await openFilm();
    await goToPayment(user);
    expect(await screen.findByText(/R7L19 tocmai au fost rezervate de altcineva/)).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Plata" })).toBeNull();

    await goToPayment(user);
    expect(await screen.findByText(/rezervate pentru tine încă [45]:\d\d/)).toBeInTheDocument();
  });

  it("eliberează locurile când clientul pleacă de la plată", async () => {
    const user = userEvent.setup();
    const { unmount } = await openFilm();
    await goToPayment(user);
    await user.click(await screen.findByRole("button", { name: /1 Locuri/ }));
    expect(releaseHold).toHaveBeenCalledWith("H-1");

    releaseHold.mockClear();
    await goToPayment(user);
    await screen.findByRole("form", { name: "Plata" });
    unmount();
    expect(releaseHold).toHaveBeenCalledWith("H-1");
  });

  it("folosește punctele contului pentru reducerea la snack bar", async () => {
    signIn("Ana");
    fetchLoyalty.mockResolvedValue({ name: "Ana", points: 400 });
    const user = userEvent.setup();
    await openFilm();
    await pickSeats(user);
    await user.click(screen.getByRole("button", { name: /Continuă spre snack bar/i }));
    await user.click(screen.getByRole("button", { name: /Adaugă suc/ }));
    expect(await screen.findByText(/Card nivel 2 \(−15%\)/)).toBeInTheDocument();
    expect(screen.getByTestId("snacks-total")).toHaveTextContent("11.90 RON");
  });

  it("pe site-ul public oprește rezervările cât timp serverul este vechi", async () => {
    vi.stubEnv("DEV", false);
    fetchConfig.mockResolvedValue({ stripe: false, api: 1, reachable: true });
    await openFilm();
    await waitFor(() => expect(screen.getByText(/Rezervările online sunt oprite/)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Continuă spre snack bar/i })).toBeDisabled();
    expect(createHold).not.toHaveBeenCalled();
  });

  it("în dezvoltare, cu server vechi, comanda rămâne locală și nu atinge serverul", async () => {
    fetchConfig.mockResolvedValue({ stripe: true, api: 1, reachable: true });
    const user = userEvent.setup();
    await openFilm();
    await payFor(user);
    await screen.findByRole("dialog", { name: /Bilet emis cu succes/i }, { timeout: 4000 });
    expect(createHold).not.toHaveBeenCalled();
    expect(createRemoteTicket).not.toHaveBeenCalled();
  });
});
