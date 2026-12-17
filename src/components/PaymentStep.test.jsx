import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import PaymentStep from "./PaymentStep";
import { LOYALTY_TIERS } from "../data/catalog";
import { fillCard } from "../test/booking";
import { ROUTER_FUTURE } from "../test/renderWithProviders";

const ui = (props) => (
  <MemoryRouter future={ROUTER_FUTURE}>
    <PaymentStep ticketsTotal={60} snacksTotal={0} onBack={() => {}} onConfirmPayment={() => {}} processingDelayMs={0} {...props} />
  </MemoryRouter>
);
const total = () => screen.getByTestId("payment-final-total");
const confirm = () => screen.getByRole("button", { name: /Confirmă plata/i });

async function applyCode(user, code) {
  await user.clear(screen.getByLabelText(/Cod promoțional/i));
  await user.type(screen.getByLabelText(/Cod promoțional/i), code);
  await user.click(screen.getByRole("button", { name: "Aplică" }));
}

describe("PaymentStep", () => {
  it("respinge numărul de card cu mai puțin de 16 cifre", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(ui({ onConfirmPayment: onConfirm }));
    await fillCard(user);
    await user.clear(screen.getByLabelText(/Număr card/i));
    await user.type(screen.getByLabelText(/Număr card/i), "123456");
    await user.click(confirm());
    expect(screen.getByRole("alert")).toHaveTextContent(/exact 16 cifre/i);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("respinge o dată de expirare din trecut", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(ui({ onConfirmPayment: onConfirm }));
    await fillCard(user);
    await user.clear(screen.getByLabelText(/Expirare/i));
    await user.type(screen.getByLabelText(/Expirare/i), "01/20");
    await user.click(confirm());
    expect(screen.getByRole("alert")).toHaveTextContent(/invalidă sau în trecut/i);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("aplică STUDENT20 (20%) și confirmă plata cu date valide", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(ui({ ticketsTotal: 100, onConfirmPayment: onConfirm }));
    await applyCode(user, "student20");
    expect(total()).toHaveTextContent("80 RON");

    await fillCard(user);
    await user.click(confirm());
    expect(onConfirm).toHaveBeenCalledWith({
      email: "sebi@unitbv.ro",
      cardName: "Sebi Constantinescu",
      finalTotal: 80,
      promo: "STUDENT20",
      usesWheel: false,
      points: 80
    });
  });

  it("codul promoțional înlocuiește reducerea de la roată, iar scoaterea lui o readuce", async () => {
    const user = userEvent.setup();
    render(ui({ ticketsTotal: 100, wheelPercent: 10 }));
    expect(total()).toHaveTextContent("90 RON");
    await applyCode(user, "STUDENT20");
    expect(total()).toHaveTextContent("80 RON");
    expect(screen.queryByText(/Roata Norocului/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Scoate" }));
    expect(total()).toHaveTextContent("90 RON");
    await applyCode(user, "GRATIS");
    expect(screen.getByRole("status")).toHaveTextContent(/invalid/);
  });

  it("scade reducerea de membru doar din snack bar", () => {
    const member = { name: "Ana", email: "a@b.ro", points: 400, tier: LOYALTY_TIERS[1] };
    render(ui({ ticketsTotal: 100, snacksTotal: 40, member }));
    expect(total()).toHaveTextContent("134 RON");
    expect(screen.getByText(/Card nivel 2 \(−15% la snack bar\)/)).toBeInTheDocument();
    expect(screen.queryByText(/la bilete\)/)).toBeNull();
  });

  it("recalculează reducerea când se schimbă totalul comenzii", async () => {
    const user = userEvent.setup();
    const { rerender } = render(ui({ ticketsTotal: 100 }));
    await applyCode(user, "STUDENT20");
    rerender(ui({ ticketsTotal: 100, snacksTotal: 50 }));
    expect(total()).toHaveTextContent("120 RON");
  });

  it("nu permite trimiterea dublă și ține butonul blocat până se termină confirmarea", async () => {
    const user = userEvent.setup();
    let resolveConfirm;
    const onConfirm = vi.fn(() => new Promise((resolve) => { resolveConfirm = resolve; }));
    render(ui({ onConfirmPayment: onConfirm }));
    await fillCard(user);
    await user.click(confirm());

    await waitFor(() => expect(screen.getByRole("button", { name: /Se procesează/i })).toBeDisabled());
    await user.click(screen.getByRole("button", { name: /Se procesează/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Înapoi la snack bar/i })).toBeDisabled();

    resolveConfirm();
    await waitFor(() => expect(confirm()).toBeEnabled());
  });

  it("afișează eroarea dacă finalizarea comenzii eșuează", async () => {
    const user = userEvent.setup();
    render(ui({ onConfirmPayment: vi.fn().mockRejectedValue(new Error("Locurile au fost ocupate")) }));
    await fillCard(user);
    await user.click(confirm());
    expect(await screen.findByRole("alert")).toHaveTextContent(/Locurile au fost ocupate/);
  });

  it("anunță o singură dată când rezervarea expiră", async () => {
    const onExpire = vi.fn();
    render(ui({ expiresAt: Date.now() - 1, onExpire }));
    await waitFor(() => expect(onExpire).toHaveBeenCalledTimes(1));
  });

  it("cu Stripe cere doar emailul", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(ui({ stripe: true, onConfirmPayment: onConfirm }));
    expect(screen.queryByLabelText(/Număr card/i)).toBeNull();
    await user.type(screen.getByLabelText(/Adresa de email/i), "sebi@unitbv.ro");
    await user.click(screen.getByRole("button", { name: /Plătește cu cardul/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
