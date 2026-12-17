import React from "react";
import { screen, within, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Routes, Route } from "react-router-dom";
import { onTestFinished, vi } from "vitest";
import MovieDetailPage from "./MovieDetailPage";
import MyTicketsPage from "./MyTicketsPage";
import AdminPage from "./AdminPage";
import Navbar from "../components/Navbar";
import { renderWithProviders } from "../test/renderWithProviders";
import { freezeDate, fillCard, payFor, pickSeats, signIn } from "../test/booking";
import { MOVIES_DATA } from "../data/moviesData";
import { verifyTicketParams } from "../utils/tickets";

const IMAX = "/film/11?ora=17:15&sala=10";

function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/film/:id" element={<MovieDetailPage />} />
        <Route path="/biletele-mele" element={<MyTicketsPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </>
  );
}

const stored = (key) => JSON.parse(localStorage.getItem(key));

describe("fluxul de rezervare", () => {
  beforeEach(() => freezeDate());
  afterEach(() => vi.useRealTimers());

  it("deschide proiecția aleasă pe card și schimbă harta când se alege altă sală", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: IMAX });
    expect(screen.getByRole("heading", { name: "Sala 10 · IMAX" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Loc R12L36 48 RON/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /11:30 2D · Sala 6/ }));
    expect(screen.getByRole("heading", { name: "Sala 6 · 2D" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Loc R15L21 30 RON/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Loc R12L36/ })).toBeNull();
  });

  it("AI-ul alege locuri libere alăturate, iar unghiul se schimbă după locul ales", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: IMAX });
    expect(screen.getByText(/Alege un loc ca să vezi cum se vede ecranul/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Alege locurile ideale/ }));
    const picked = screen.getAllByRole("button", { pressed: true, name: /^Loc R\d+L\d+ / });
    expect(picked).toHaveLength(2);
    picked.forEach((b) => expect(b).not.toBeDisabled());
    expect(screen.getByText(/AI-ul a ales/)).toBeInTheDocument();
    expect(screen.getByText(/îți ocupă \d+° din privire/)).toBeInTheDocument();

    await pickSeats(user, ["R12L1"]);
    expect(screen.getByText(/rândul 12, locul 1/)).toBeInTheDocument();
    expect(screen.getByText(/° spre dreapta/)).toBeInTheDocument();
    expect(screen.queryByText(/AI-ul a ales/)).toBeNull();
  });

  it("arată trailerul de pe YouTube pe pagina filmului", () => {
    renderWithProviders(<App />, { route: IMAX });
    const player = screen.getByTitle("Trailer Dune: Part Three");
    expect(player.tagName).toBe("IFRAME");
    expect(player.getAttribute("src")).toBe("https://www.youtube-nocookie.com/embed/NdvqHc56lE0?rel=0");
  });

  it("ascunde orele trecute din ziua curentă", () => {
    freezeDate("2026-12-17T15:00:00Z"); // 17:00 la Brașov
    renderWithProviders(<App />, { route: "/film/11" });
    expect(screen.queryByRole("button", { name: /14:15/ })).toBeNull();
    expect(screen.getByRole("button", { name: /17:15 IMAX/ })).toBeInTheDocument();
  });

  it("nu lasă trecerea la pașii următori fără locuri și golește selecția la schimbarea zilei", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: IMAX });
    expect(screen.getByRole("button", { name: /2 Snack bar/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /3 Plată/ })).toBeDisabled();

    await pickSeats(user);
    expect(screen.getByRole("button", { name: /2 Snack bar/ })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /Data Azi/ }));
    await user.click(screen.getByRole("button", { name: "Sâmbătă, 19 Decembrie 2026" }));
    expect(screen.queryAllByRole("button", { name: /selectat$/ })).toHaveLength(0);
    expect(screen.getByRole("button", { name: /2 Snack bar/ })).toBeDisabled();
  });

  it("emite un bilet cu cod unic, QR semnat, salvează locurile și actualizează încasările", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: IMAX });
    await payFor(user);

    const success = await screen.findByRole("dialog", { name: /Bilet emis cu succes/i }, { timeout: 4000 });
    expect(within(success).getByText("IMAX · Sala 10")).toBeInTheDocument();
    const code = within(success).getByTestId("ticket-code").textContent.replace("Cod bilet: ", "");
    expect(code).toMatch(/^NIII7-/);

    const qr = within(success).getByAltText(/Cod QR/i).getAttribute("src");
    const qrTarget = new URL(decodeURIComponent(qr.split("data=")[1]));
    expect(qrTarget.pathname).toBe("/validare");
    expect(verifyTicketParams(qrTarget.searchParams).valid).toBe(true);
    expect(qrTarget.searchParams.get("id")).toBe(code);

    expect(stored("cinema_tickets")).toHaveLength(1);
    expect(stored("cinema_tickets")[0]).toMatchObject({ id: code, price: 96, hall: 10, points: 0, time: "17:15" });
    expect(stored("cinema_revenue")).toBe(96);

    await user.click(within(success).getByRole("button", { name: "Închide" }));
    expect(screen.getByRole("button", { name: "Loc R7L19 48 RON ocupat" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Loc R7L20 48 RON ocupat" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Biletele Mele \(1\)/ })).toBeInTheDocument();
  });

  it("aplică snack bar, cardul de membru și roata, apoi adaugă punctele și consumă roata", async () => {
    signIn("Ana");
    localStorage.setItem("cinema_wheel", JSON.stringify({ day: "2026-12-17", percent: 10, id: "", used: false }));
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: IMAX });

    await pickSeats(user);
    await user.click(screen.getByRole("button", { name: /Continuă spre snack bar/i }));
    expect(screen.getByText("Potrivit pentru cele 2 locuri alese").closest("article")).toHaveTextContent("Meniu Duo");
    await user.click(screen.getByRole("button", { name: "Adaugă Meniu Duo" }));
    await user.click(screen.getByRole("button", { name: "Adaugă M&M's" }));
    await user.click(screen.getByRole("button", { name: "Adaugă M&M's" }));
    expect(screen.getByTestId("snacks-total")).toHaveTextContent("75.60 RON"); // 84 - 10%
    expect(screen.getByText("171.60 RON")).toBeInTheDocument(); // bara de jos: bilete + snack bar, ca la plată
    await user.click(screen.getByRole("button", { name: /Continuă spre plată/i }));

    // 96 + 75.60 = 171.60, minus 10% (17.16) = 154.44
    expect(await screen.findByTestId("payment-final-total")).toHaveTextContent("154.44 RON");
    expect(screen.getByText("154 de puncte")).toBeInTheDocument();
    await fillCard(user);
    await user.click(screen.getByRole("button", { name: /Confirmă plata/i }));
    await screen.findByRole("dialog", { name: /Bilet emis cu succes/i }, { timeout: 4000 });

    expect(stored("cinema_tickets")[0]).toMatchObject({ price: 154.44, points: 154 });
    expect(stored("cinema_tickets")[0].snacksText).toContain("2x M&M's");
    expect(stored("cinema_wheel").used).toBe(true);
    expect(screen.getByText("154 pct")).toBeInTheDocument();
  });

  it("păstrează locurile și coșul când te întorci de la plată", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: IMAX });
    await pickSeats(user);
    await user.click(screen.getByRole("button", { name: /Continuă spre snack bar/i }));
    await user.click(screen.getByRole("button", { name: "Adaugă M&M's" }));
    await user.click(screen.getByRole("button", { name: /Continuă spre plată/i }));
    await user.click(await screen.findByRole("button", { name: /Înapoi la snack bar/i }));
    expect(screen.getByTestId("snacks-total")).toHaveTextContent("15 RON");
    await user.click(screen.getByRole("button", { name: /Înapoi la locuri/i }));
    expect(screen.getAllByRole("button", { name: /selectat$/ })).toHaveLength(2);
  });

  it("la VIP nu vinde ce este deja inclus în bilet", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: "/film/11?ora=20:00&sala=11" });
    await pickSeats(user, ["R3L5", "R3L6"]);
    await user.click(screen.getByRole("button", { name: /Continuă spre snack bar/i }));
    expect(screen.getByText(/sunt deja în biletul VIP/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Adaugă (Meniu|popcorn|nachos|suc|Prigat)/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Adaugă Apă plată 0.5L" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adaugă M&M's" })).toBeInTheDocument();
  });

  it("grupează orele pe săli, iar locurile alese se pot scoate din bara de jos", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: IMAX });
    const cards = within(screen.getByRole("group", { name: "Sala și ora" })).getAllByRole("region");
    expect(cards.map((c) => c.getAttribute("aria-label"))).toEqual(["IMAX · Sala 10", "2D · Sala 6", "VIP · Sala 11"]);
    expect(within(cards[0]).getAllByRole("button").map((b) => b.textContent)).toEqual(["14:15", "17:15", "20:15"]);
    expect(within(cards[0]).getByRole("button", { name: /17:15/ })).toHaveAttribute("aria-pressed", "true");

    await pickSeats(user);
    expect(screen.getByText("Locurile tale (2)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Renunță la rândul 7, locul 19" }));
    expect(screen.getAllByRole("button", { name: /selectat$/ })).toHaveLength(1);
    expect(screen.queryByText(/cele mai bune locuri/i)).toBeNull();
  });

  it("limitează o comandă la 8 locuri", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: "/film/11?ora=11:30&sala=6" });
    for (const seat of screen.getAllByRole("button", { name: /disponibil$/ }).slice(0, 9)) await user.click(seat);
    expect(screen.getAllByRole("button", { name: /selectat$/ })).toHaveLength(8);
    expect(screen.getByText(/cel mult 8 locuri/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Continuă spre snack bar/i }));
    expect(screen.queryByText(/cel mult 8 locuri/i)).toBeNull();
  });

  it("afișează mesaj de rezervă dacă trailerul nu se poate reda", async () => {
    const dune = MOVIES_DATA.find((m) => m.id === 11);
    dune.trailer = "/trailer.mp4";
    onTestFinished(() => {
      dune.trailer = "";
    });
    renderWithProviders(<App />, { route: "/film/11" });
    const video = document.querySelector("video");
    expect(video).not.toBeNull();
    act(() => {
      video.dispatchEvent(new Event("error"));
    });
    expect(await screen.findByText(/nu este disponibil momentan/i)).toBeInTheDocument();
    expect(document.querySelector("video")).toBeNull();
  });

  it("arată pagină de eroare pentru un film inexistent", () => {
    renderWithProviders(<App />, { route: "/film/9999" });
    expect(screen.getByRole("heading", { name: /Film negăsit/i })).toBeInTheDocument();
  });

  it("panoul de admin poate reseta comenzile după confirmare", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "cinema_tickets",
      JSON.stringify([
        { id: "NIII7-A-1", movie: "Dune [IMAX]", date: "Luni, 1 Decembrie 2026", time: "19:00", seats: "R1L1", price: 45, email: "a@b.ro" }
      ])
    );
    localStorage.setItem("cinema_revenue", "45");
    renderWithProviders(<App />, { route: "/admin" });

    expect(screen.getByText(/45.00 RON/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Resetează datele/i }));
    await user.click(screen.getByRole("button", { name: /Da, șterge tot/i }));

    expect(screen.getByText(/Nicio comandă înregistrată/i)).toBeInTheDocument();
    await waitFor(() => expect(stored("cinema_tickets")).toEqual([]));
    expect(stored("cinema_revenue")).toBe(0);
  });

  it("arată biletele vechi, fără număr de sală", () => {
    localStorage.setItem(
      "cinema_tickets",
      JSON.stringify([
        { id: "NIII7-A-1", movie: "Dune [IMAX]", format: "IMAX", date: "Luni, 1 Decembrie 2026", time: "19:00", seats: "R1L1", price: 45 }
      ])
    );
    renderWithProviders(<App />, { route: "/biletele-mele" });
    expect(screen.getByText("Dune [IMAX]")).toBeInTheDocument();
    expect(screen.getByText("Locuri: R1L1")).toBeInTheDocument();
  });

  it("ignoră datele corupte din localStorage fără să crape aplicația", () => {
    localStorage.setItem("cinema_tickets", JSON.stringify({ nu: "o listă" }));
    localStorage.setItem("cinema_revenue", JSON.stringify("abc"));
    localStorage.setItem("cinema_wheel", JSON.stringify({ day: "ieri", percent: 100 }));
    localStorage.setItem("cinema_session", JSON.stringify("Ana"));
    renderWithProviders(<App />, { route: "/biletele-mele" });
    expect(screen.getByText(/Nu ai niciun bilet activ/i)).toBeInTheDocument();
  });
});
