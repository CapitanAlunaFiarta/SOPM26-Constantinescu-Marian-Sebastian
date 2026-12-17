import { screen } from "@testing-library/react";
import { vi } from "vitest";

/** Joi, 17 decembrie 2026, ora 10:00 la Brașov: toate proiecțiile zilei sunt încă deschise. */
export const MORNING = "2026-12-17T08:00:00Z";

/** Fixează doar data; temporizatoarele rămân reale, ca userEvent să meargă normal. */
export function freezeDate(iso = MORNING) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
}

/** Un client cu cont, deci cu card de membru. */
export function signIn(name) {
  const user = { id: "u1", email: `${name.toLowerCase()}@test.ro`, name, isAdmin: false };
  localStorage.setItem("cinema_session", JSON.stringify({ accessToken: "T", refreshToken: "R", expiresAt: Date.now() + 3600000, user }));
}

export async function fillCard(user, email = "sebi@unitbv.ro") {
  await user.clear(screen.getByLabelText(/Adresa de email/i));
  await user.type(screen.getByLabelText(/Adresa de email/i), email);
  await user.type(screen.getByLabelText(/Numele de pe card/i), "Sebi Constantinescu");
  await user.type(screen.getByLabelText(/Număr card/i), "4521123456789010");
  await user.type(screen.getByLabelText(/Expirare/i), "12/39");
  await user.type(screen.getByLabelText(/CVV/i), "123");
}

/** Alege locurile date, dacă nu sunt deja alese. */
export async function pickSeats(user, ids = ["R7L19", "R7L20"]) {
  for (const id of ids) {
    const seat = screen.getByRole("button", { name: new RegExp(`^Loc ${id} `) });
    if (seat.getAttribute("aria-pressed") === "false") await user.click(seat);
  }
}

export async function goToPayment(user) {
  await pickSeats(user);
  await user.click(screen.getByRole("button", { name: /Continuă spre snack bar/i }));
  await user.click(screen.getByRole("button", { name: /Sari peste snack bar/i }));
}

export async function payFor(user) {
  await goToPayment(user);
  await screen.findByRole("form", { name: "Plata" });
  await fillCard(user);
  await user.click(screen.getByRole("button", { name: /Confirmă plata/i }));
}
