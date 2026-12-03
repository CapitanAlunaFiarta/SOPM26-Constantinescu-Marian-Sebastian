import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const SIG = "0123456789abcdef01234567";
const ticket = {
  id: "NIII7-SERVERTEST", movieTitle: "Interstellar", format: "IMAX",
  date: "Vineri, 4 Decembrie 2026", time: "12:00", seats: "R4L6, R4L7"
};

async function renderValidate(url, backend) {
  vi.resetModules();
  vi.stubEnv("VITE_BACKEND_URL", backend);
  const { default: ValidateTicketPage } = await import("./ValidateTicketPage");
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/validare" element={<ValidateTicketPage />} />
      </Routes>
    </MemoryRouter>
  );
}

const query = new URLSearchParams({
  id: ticket.id, film: "Alt film", data: ticket.date, ora: ticket.time, locuri: "R1L1", format: "IMAX", sig: SIG
}).toString();

describe("validare cu server", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  test("afișează datele de pe server, nu pe cele din link", async () => {
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ valid: true, reason: "ok", used: false, ticket }) });
    await renderValidate(`/validare?${query}`, "https://api.test/cinema-api");
    expect(await screen.findByText("BILET VALID — ACCES PERMIS")).toBeTruthy();
    expect(screen.getByText("Interstellar")).toBeTruthy();
    expect(screen.getByText("LOCURI: R4L6, R4L7")).toBeTruthy();
    expect(screen.queryByText("Alt film")).toBeNull();
    expect(fetch.mock.calls[0][0]).toContain(`/validate?id=${ticket.id}&sig=${SIG}`);
  });

  test("bilet deja scanat la intrare", async () => {
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ valid: true, reason: "ok", used: true, ticket }) });
    await renderValidate(`/validare?${query}`, "https://api.test/cinema-api");
    expect(await screen.findByText("BILET DEJA FOLOSIT")).toBeTruthy();
  });

  test("bilet necunoscut pe server este invalid", async () => {
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ valid: false, reason: "unknown" }) });
    await renderValidate(`/validare?${query}`, "https://api.test/cinema-api");
    expect(await screen.findByText("BILET INVALID")).toBeTruthy();
    expect(screen.getByText(/nu figurează în sistemul/)).toBeTruthy();
  });

  test("fără internet nu se declară valid", async () => {
    fetch.mockRejectedValue(new Error("offline"));
    await renderValidate(`/validare?${query}`, "https://api.test/cinema-api");
    expect(await screen.findByText("BILET INVALID")).toBeTruthy();
    expect(screen.getByText(/Nu m-am putut conecta/)).toBeTruthy();
  });
});
