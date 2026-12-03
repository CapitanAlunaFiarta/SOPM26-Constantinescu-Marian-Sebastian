import React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Routes, Route } from "react-router-dom";
import { vi } from "vitest";
import MovieDetailPage from "./MovieDetailPage";
import { renderWithProviders } from "../test/renderWithProviders";

const SIG = "0123456789abcdef01234567";

vi.mock("../services/backend", () => ({
  BACKEND_URL: "https://api.test",
  fetchSlotSeats: vi.fn(async () => ["R1L1"]),
  createRemoteTicket: vi.fn()
}));

import { createRemoteTicket, fetchSlotSeats } from "../services/backend";

function App() {
  return (
    <Routes>
      <Route path="/film/:id" element={<MovieDetailPage />} />
    </Routes>
  );
}

async function payFor(user) {
  await user.click(screen.getByRole("button", { name: /AI Sweet-Spot/i }));
  await user.click(screen.getByRole("button", { name: /CONTINUĂ SPRE SNACKS/i }));
  await user.click(screen.getByRole("button", { name: /MERGI LA PLATĂ/i }));
  const dialog = screen.getByRole("dialog", { name: /Finalizare Plată/i });
  await user.type(within(dialog).getByLabelText(/Adresa de Email/i), "sebi@unitbv.ro");
  await user.type(within(dialog).getByLabelText(/Numele de pe card/i), "Sebi Constantinescu");
  await user.type(within(dialog).getByLabelText(/Număr Card/i), "4521123456789010");
  await user.type(within(dialog).getByLabelText(/Expirare/i), "12/39");
  await user.type(within(dialog).getByLabelText(/CVV/i), "123");
  await user.click(within(dialog).getByRole("button", { name: /CONFIRMĂ PLATA/i }));
}

describe("rezervare cu server", () => {
  beforeEach(() => {
    localStorage.clear();
    createRemoteTicket.mockReset();
  });

  it("marchează pe hartă locurile ocupate de pe server", async () => {
    renderWithProviders(<App />, { route: "/film/1" });
    expect(await screen.findByRole("button", { name: /Loc R1L1 .* ocupat$/ })).toBeDisabled();
    expect(fetchSlotSeats).toHaveBeenCalled();
  });

  it("folosește id-ul și semnătura emise de server în QR", async () => {
    createRemoteTicket.mockImplementation(async (payload) => ({
      status: "created",
      ticket: { id: "NIII7-SERVERTEST", movieTitle: payload.movieTitle, seats: payload.seats.join(", "), sig: SIG }
    }));
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: "/film/1" });
    await payFor(user);

    const success = await screen.findByRole("dialog", { name: /Bilet emis cu succes/i }, { timeout: 4000 });
    expect(within(success).getByTestId("ticket-code")).toHaveTextContent("NIII7-SERVERTEST");
    const qr = within(success).getByAltText(/Cod QR/i).getAttribute("src");
    expect(decodeURIComponent(qr)).toContain(`sig=${SIG}`);
    expect(createRemoteTicket.mock.calls[0][0]).toMatchObject({ email: "sebi@unitbv.ro", format: "IMAX" });
  });

  it("nu emite bilet dacă serverul spune că locurile sunt luate", async () => {
    createRemoteTicket.mockResolvedValue({ status: "conflict", seats: ["R4L6"] });
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: "/film/1" });
    await payFor(user);

    expect(await screen.findByText(/Locurile R4L6 au fost luate între timp/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: /Bilet emis cu succes/i })).toBeNull();
    expect(JSON.parse(localStorage.getItem("cinema_tickets") || "[]")).toHaveLength(0);
  });
});
