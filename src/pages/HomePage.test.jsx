import React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Routes, Route, useLocation } from "react-router-dom";
import { vi } from "vitest";
import HomePage from "./HomePage";
import ClubPage from "./ClubPage";
import { monthGrid } from "../components/DatePicker";
import { renderWithProviders } from "../test/renderWithProviders";
import { freezeDate, signIn } from "../test/booking";

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

const open = (route = "/") =>
  renderWithProviders(
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/club" element={<ClubPage />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    { route }
  );

const titles = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
const card = (title) => screen.getByRole("heading", { level: 3, name: title }).closest("article");

describe("programul", () => {
  beforeEach(() => freezeDate());
  afterEach(() => vi.useRealTimers());

  it("caută doar după titlu, fără diacritice sau majuscule", async () => {
    const user = userEvent.setup();
    open();
    expect(titles()).toHaveLength(14);
    const search = screen.getByLabelText("Titlul filmului");
    await user.type(search, "DÚNE");
    expect(titles()).toEqual(["Dune: Part Three"]);
    await user.clear(search);
    await user.type(search, "horror");
    expect(titles()).toEqual([]);
  });

  it("filtrează pe format și arată doar orele acelui format", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: "4DX" }));
    const shown = within(card("Project Hail Mary")).getAllByRole("button", { name: /ora/ });
    expect(shown.map((b) => b.textContent)).toEqual(["13:004DX · S8"]);
    expect(titles()).not.toContain("Michael");
  });

  it("ține cont de formatul din link", () => {
    open("/?format=VIP");
    expect(titles()).toEqual(["Dune: Part Three", "Michael", "The Devil Wears Prada 2"]);
  });

  it("arată durata și vârsta, iar ora de pe card deschide proiecția ei", async () => {
    const user = userEvent.setup();
    open();
    const dune = card("Dune: Part Three");
    expect(within(dune).getByText(/150 min/)).toBeInTheDocument();
    expect(within(dune).getByText("PG-13")).toBeInTheDocument();
    await user.click(within(dune).getByRole("button", { name: /ora 17:15, sala 10/ }));
    expect(await screen.findByTestId("where")).toHaveTextContent("/film/11?ora=17%3A15&sala=10");
  });

  it("ascunde orele trecute azi și le arată din nou pentru mâine", async () => {
    freezeDate("2026-12-17T17:00:00Z"); // 19:00 la Brașov
    const user = userEvent.setup();
    open();
    expect(within(card("Toy Story 5")).getByText(/Nu mai sunt proiecții/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Data Azi/ }));
    expect(screen.getByRole("button", { name: "Miercuri, 16 Decembrie 2026" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Vineri, 18 Decembrie 2026" }));
    expect(within(card("Toy Story 5")).getAllByRole("button", { name: /ora/ })).toHaveLength(3);
  });

  it("propune ziua următoare după ultima proiecție", () => {
    freezeDate("2026-12-17T21:30:00Z"); // 23:30 la Brașov
    open();
    expect(screen.getByRole("button", { name: /Data Vineri, 18 Decembrie 2026/ })).toBeInTheDocument();
  });

  it("calendarul merge cel mult 30 de zile înainte și se închide cu Escape", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: /Data Azi/ }));
    expect(screen.getByRole("button", { name: "Luna precedentă" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Luna următoare" }));
    expect(screen.getByText("Ianuarie 2027")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Luna următoare" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sâmbătă, 16 Ianuarie 2027" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Duminică, 17 Ianuarie 2027" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Alege data" })).toBeNull();
  });

  it("așază zilele cu luni pe prima coloană", () => {
    expect(monthGrid("2026-12").slice(0, 2)).toEqual([null, "2026-12-01"]); // 1 decembrie 2026 este marți
    expect(monthGrid("2027-02")[0]).toBe("2027-02-01"); // luni
    expect(monthGrid("2028-02").at(-1)).toBe("2028-02-29");
  });
});

describe("cardul de membru", () => {
  it("trimite la crearea contului, pentru că așa devii membru", async () => {
    const user = userEvent.setup();
    open("/club");
    await user.click(screen.getByRole("button", { name: "Creează cont" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/cont?nou=1");
  });

  it("arată nivelul și progresul din punctele biletelor", () => {
    localStorage.setItem("cinema_tickets", JSON.stringify([{ id: "A", points: 250 }, { id: "B", points: 60 }, { id: "vechi" }]));
    freezeDate();
    signIn("Ana");
    open("/club");
    const member = screen.getByTestId("member-card");
    expect(member).toHaveClass("tier-silver");
    expect(within(member).getByText("Ana")).toBeInTheDocument();
    expect(within(member).getByText("310")).toBeInTheDocument();
    expect(screen.getByText("490 de puncte")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Creează cont" })).toBeNull();
    vi.useRealTimers();
  });
});
