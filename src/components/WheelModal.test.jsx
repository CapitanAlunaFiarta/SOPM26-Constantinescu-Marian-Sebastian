import React from "react";
import { screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import WheelModal from "./WheelModal";
import Navbar from "./Navbar";
import { renderWithProviders } from "../test/renderWithProviders";

function setup() {
  return renderWithProviders(
    <>
      <Navbar />
      <input aria-label="câmp text" />
      <WheelModal />
    </>
  );
}

const dialog = () => screen.queryByRole("dialog", { name: /Roata Norocului/i });

function fakeTime(iso) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(iso));
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

describe("WheelModal", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("se deschide cu tasta G, dar nu în timp ce scrii într-un câmp de text", async () => {
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByLabelText("câmp text"), "gigi");
    expect(dialog()).not.toBeInTheDocument();
    act(() => screen.getByLabelText("câmp text").blur());
    await user.keyboard("g");
    expect(dialog()).toBeInTheDocument();
  });

  it.each([[0, 5], [0.5, 10], [0.99, 15]])("pentru %s dă %s%% și oprește segmentul sub săgeată", async (random, percent) => {
    const user = fakeTime("2026-12-17T08:00:00Z");
    vi.spyOn(Math, "random").mockReturnValue(random);
    setup();
    await user.click(screen.getByRole("button", { name: /Roata Norocului/i }));
    await user.click(screen.getByRole("button", { name: /Învârte roata/i }));
    expect(screen.getByRole("status")).not.toHaveTextContent("Ai câștigat");
    await act(async () => {
      vi.advanceTimersByTime(5400);
    });
    expect(screen.getByRole("status")).toHaveTextContent(`Ai câștigat ${percent}% reducere`);

    const rotation = Number(/rotate\((.+)deg\)/.exec(screen.getByTestId("wheel-circle").style.transform)[1]);
    const pointerAngle = (((-rotation % 360) + 360) % 360);
    expect([5, 10, 15][Math.floor(pointerAngle / 30) % 3]).toBe(percent);
    // Se oprește departe de știfturi, ca premiul să fie limpede.
    expect(Math.abs((pointerAngle % 30) - 15)).toBeLessThanOrEqual(6.01);

    await user.click(screen.getByRole("button", { name: "Alege un film" }));
    expect(dialog()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Roata Norocului/i })).toHaveTextContent(`−${percent}%`);
  });

  it("permite o singură învârtire pe zi", async () => {
    const user = fakeTime("2026-12-17T08:00:00Z");
    const first = setup();
    await user.click(screen.getByRole("button", { name: /Roata Norocului/i }));
    await user.click(screen.getByRole("button", { name: /Învârte roata/i }));
    await act(async () => {
      vi.advanceTimersByTime(5400);
    });
    expect(screen.queryByRole("button", { name: /Învârte roata/i })).toBeNull();
    first.unmount();

    vi.setSystemTime(new Date("2026-12-18T08:00:00Z"));
    setup();
    await user.click(screen.getByRole("button", { name: /Roata Norocului/i }));
    expect(screen.getByRole("button", { name: /Învârte roata/i })).toBeEnabled();
  });

  it("după ce reducerea a fost folosită, invită înapoi mâine", async () => {
    const user = fakeTime("2026-12-17T08:00:00Z");
    localStorage.setItem("cinema_wheel", JSON.stringify({ day: "2026-12-17", percent: 10, id: "", used: true }));
    setup();
    await user.click(screen.getByRole("button", { name: /Roata Norocului/i }));
    expect(screen.getByRole("button", { name: /Revino mâine/i })).toBeDisabled();
  });

  it("se închide cu Escape", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button", { name: /Roata Norocului/i }));
    expect(dialog()).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(dialog()).not.toBeInTheDocument();
  });
});
