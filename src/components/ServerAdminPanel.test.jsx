import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import ServerAdminPanel from "./ServerAdminPanel";
import { renderWithProviders } from "../test/renderWithProviders";

vi.mock("../services/backend", async (original) => ({
  ...(await original()),
  fetchConfig: vi.fn(async () => ({ stripe: false, api: 2, reachable: true })),
  fetchProgram: vi.fn(async () => null),
  fetchMyTickets: vi.fn(async () => null),
  fetchLoyalty: vi.fn(async () => null),
  fetchAdminData: vi.fn(),
  saveMovie: vi.fn()
}));

import { fetchAdminData, saveMovie } from "../services/backend";

const DUNE = { id: 1, title: "Dune", active: true, showtimes: [{ time: "16:15", hall: 4 }, { time: "18:00", hall: 10 }] };

async function openPanel() {
  localStorage.setItem(
    "cinema_session",
    JSON.stringify({ accessToken: "T", refreshToken: "R", expiresAt: Date.now() + 3600000, user: { id: "u1", email: "a@b.ro", isAdmin: true } })
  );
  fetchAdminData.mockResolvedValue({ stats: { count: 0, revenue: 0, used: 0, byMovie: [], recent: [] }, movies: [DUNE] });
  renderWithProviders(<ServerAdminPanel />);
  return screen.findByLabelText("Proiecții pentru Dune");
}

describe("ServerAdminPanel", () => {
  beforeEach(() => saveMovie.mockReset());

  it("modifică proiecțiile unui film scrise ca ora/sala/format", async () => {
    saveMovie.mockResolvedValue({ status: "ok", movie: DUNE });
    const user = userEvent.setup();
    const field = await openPanel();
    expect(field).toHaveValue("16:15/4/2D, 18:00/10");
    await user.clear(field);
    await user.type(field, "20:30/7/2d");
    await user.click(screen.getByRole("button", { name: /Salvează/i }));
    expect(saveMovie.mock.calls[0]).toContainEqual({ showtimes: [{ time: "20:30", hall: 7, format: "2D" }] });
  });

  it("trimite filmul nou cu genuri, durată și săli și explică suprapunerea", async () => {
    saveMovie.mockResolvedValue({
      status: "error", error: "hall_conflict", details: { hall: 10, shows: ["Dune (18:00)", "Film Nou (18:30)"] }
    });
    const user = userEvent.setup();
    await openPanel();
    await user.type(screen.getByLabelText("Titlu"), "Film Nou");
    await user.type(screen.getByLabelText("Genuri"), "Dramă, Comedie");
    await user.type(screen.getByLabelText(/^Proiecții \(ora\/sala/), "18:30/10");
    await user.click(screen.getByRole("button", { name: /Adaugă/i }));

    expect(saveMovie.mock.calls[0]).toContainEqual(
      expect.objectContaining({ title: "Film Nou", genres: ["Dramă", "Comedie"], duration: 120, showtimes: [{ time: "18:30", hall: 10 }] })
    );
    expect(await screen.findByText(/Sala 10 este ocupată: Dune \(18:00\) se suprapune cu Film Nou/)).toBeInTheDocument();
  });
});
