import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import SeatMap from "./SeatMap";
import { HALLS, hallCapacity } from "../data/catalog";

const blocksOf = (row) =>
  [...screen.getByRole("group", { name: `Rândul ${row}` }).querySelectorAll(".seat-block")].map((b) => b.children.length);

describe("SeatMap", () => {
  it.each([1, 5, 8, 10, 11])("desenează sala %s cu toate locurile ei", (id) => {
    render(<SeatMap hall={HALLS[id]} onToggleSeat={() => {}} />);
    const map = screen.getByRole("group", { name: "Harta locurilor din sală" });
    expect(within(map).getAllByRole("button")).toHaveLength(hallCapacity(HALLS[id]));
  });

  it("împarte sala 4DX în platforme de câte 4 locuri și trimite prețul proiecției", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<SeatMap hall={HALLS[9]} occupiedSeats={["R1L1"]} onToggleSeat={onToggle} />);
    expect(blocksOf(1)).toEqual([4, 4, 4]);
    expect(blocksOf(9)).toEqual([4, 4, 4, 4]);
    expect(screen.getByRole("button", { name: "Loc R1L1 52 RON ocupat" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /Loc R6L5 / }));
    expect(onToggle).toHaveBeenCalledWith({ id: "R6L5", row: 6, col: 5, price: 52 });
  });

  it("aceeași sală are prețul și titlul formatului în care rulează filmul", () => {
    const { rerender } = render(<SeatMap hall={HALLS[6]} format="2D" onToggleSeat={() => {}} />);
    expect(screen.getByRole("heading", { name: "Sala 6 · 2D" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Loc R15L21 30 RON disponibil" })).toBeInTheDocument();
    rerender(<SeatMap hall={HALLS[6]} format="3D" onToggleSeat={() => {}} />);
    expect(screen.getByRole("heading", { name: "Sala 6 · 3D" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Loc R15L21 36 RON disponibil" })).toBeInTheDocument();
  });

  it("intră pe hartă cu un singur Tab și merge cu săgețile peste locurile ocupate", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<SeatMap hall={HALLS[11]} occupiedSeats={["R1L1", "R2L3", "R2L4"]} onToggleSeat={onToggle} />);
    await user.tab();
    expect(screen.getByRole("button", { name: /^Loc R1L2 / })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: /^Loc R2L2 / })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: /^Loc R2L5 / })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onToggle).toHaveBeenCalledWith({ id: "R2L5", row: 2, col: 5, price: 60 });
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it("arată câte locuri mai sunt libere", () => {
    render(<SeatMap hall={HALLS[11]} occupiedSeats={["R1L1", "R2L3"]} onToggleSeat={() => {}} />);
    expect(screen.getByText(/locuri libere din 39/)).toHaveTextContent("37 locuri libere din 39");
  });

  it("marchează spațiul pentru fotoliu rulant din sala VIP", () => {
    render(<SeatMap hall={HALLS[11]} onToggleSeat={() => {}} />);
    expect(blocksOf(1)).toEqual([5, 1, 3]);
    expect(screen.getByRole("button", { name: "Loc R1L6 pentru fotoliu rulant 60 RON disponibil" })).toBeInTheDocument();
    expect(screen.getByText("Spațiu pentru fotoliu rulant")).toBeInTheDocument();
  });
});
