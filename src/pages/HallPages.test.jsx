import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, fireEvent, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test/renderWithProviders";
import ImaxPage from "./ImaxPage";
import FourDxPage from "./FourDxPage";
import VipLoungePage from "./VipLoungePage";
import { flashAt, motionAt } from "../scene/motion";
import { JET_IN, SPEAKERS, soundsAt } from "../scene/sound";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-17T08:00:00+02:00"));
  // jsdom nu are WebGL; paginile trebuie să rămână întregi și fără animație.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Pagina IMAX", () => {
  it("arată formatele până la 1.43:1, cu imaginea câștigată față de 2.39:1", () => {
    const { container } = renderWithProviders(<ImaxPage />);
    const laser = screen.getByRole("button", { name: /1\.43:1.*laser dublu.*\+67%/ });
    expect(screen.getByRole("button", { name: /2\.39:1/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /1\.90:1.*\+26%/ })).toBeInTheDocument();

    fireEvent.click(laser);
    expect(laser).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".reveal-image").style.clipPath).toMatch(/^inset\(0%? /);
  });

  it("schimbă zona de sunet", () => {
    renderWithProviders(<ImaxPage />);
    const ceiling = screen.getByText(/tunetul trece pe deasupra/);
    expect(ceiling).not.toHaveClass("on");
    fireEvent.click(screen.getByRole("button", { name: "Tavan" }));
    expect(ceiling).toHaveClass("on");
  });

  it("are 12 canale, iar avionul se aude din spate înainte să intre în imagine", () => {
    expect(Object.values(SPEAKERS).flat()).toHaveLength(12);
    const [, , before, loud] = soundsAt("rear", 1)[0];
    const [, , after] = soundsAt("rear", JET_IN)[0];
    expect(before).toBeGreaterThan(0);
    expect(loud).toBeGreaterThan(0.8);
    expect(after).toBeCloseTo(-25);
  });

  it("listează doar filmele IMAX și duce direct la proiecția aleasă", () => {
    renderWithProviders(<ImaxPage />);
    const list = within(screen.getByRole("region", { name: "Azi în IMAX" }));
    expect(list.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Dune: Part Three", "The Odyssey"]);
    expect(list.getByRole("link", { name: "Dune: Part Three, ora 17:15, sala 10" })).toHaveAttribute(
      "href",
      "/film/11?ora=17%3A15&sala=10"
    );
  });

  it("arată programul de mâine după ultima proiecție IMAX de azi", () => {
    vi.setSystemTime(new Date("2026-12-17T23:30:00+02:00"));
    renderWithProviders(<ImaxPage />);
    expect(screen.getByRole("region", { name: "Mâine în IMAX" })).toBeInTheDocument();
  });
});

describe("Pagina 4DX", () => {
  it("arată efectele scenei alese", () => {
    renderWithProviders(<FourDxPage />);
    expect(screen.getByText("Ceață").closest("li")).not.toHaveClass("on");

    fireEvent.click(screen.getByRole("button", { name: "Furtună" }));
    expect(screen.getByRole("heading", { name: /Furtună/ })).toBeInTheDocument();
    expect(screen.getByText("Ceață").closest("li")).toHaveClass("on");
  });

  it("rămâne completă în browserele fără WebGL", async () => {
    const { container } = renderWithProviders(<FourDxPage />);
    await waitFor(() => expect(container.querySelector("canvas")).toBeNull());
    expect(screen.queryByRole("button", { name: /mișcarea/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Avengers: Doomsday, ora 19:00, sala 8" })).toBeInTheDocument();
  });

  it("fulgerul luminează o singură dată la 6 secunde, nu stroboscopic", () => {
    const samples = Array.from({ length: 1200 }, (_, i) => flashAt(i / 100));
    const starts = samples.filter((v, i) => i > 0 && v > 0 && samples[i - 1] === 0);
    expect(starts).toHaveLength(2);
  });

  it("scaunele se înclină lin, fără salturi între cadre", () => {
    for (const mode of ["chase", "storm", "flight"]) {
      for (let t = 0; t < 30; t += 1 / 60) {
        expect(Math.abs(motionAt(mode, t + 1 / 60).roll - motionAt(mode, t).roll)).toBeLessThan(0.1);
      }
    }
  });
});

describe("Pagina VIP", () => {
  it("arată harta reală a sălii și ora la care se deschide lounge-ul", () => {
    const { container } = renderWithProviders(<VipLoungePage />);
    expect(container.querySelectorAll(".vip-map i")).toHaveLength(39);
    expect(screen.getByText(/te așteptăm de la 19:30/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dune: Part Three, ora 20:00, sala 11" })).toBeInTheDocument();
  });
});
