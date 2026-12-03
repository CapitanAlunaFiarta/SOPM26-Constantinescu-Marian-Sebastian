import { SNACKS_PRICES } from "./movies";

const PERCENT_CODES = ["STUDENT20", "CORPULN", "VIP15", "NIII7PRO"];
const PERCENT_DISCOUNT = 0.2;
const FREE_VIP_CAP = 150;

export const EMPTY_SNACKS = { popcorn: 0, nachos: 0, soda: 0 };

export const SNACK_ITEMS = [
  { key: "popcorn", emoji: "🍿", title: "Popcorn Mare" },
  { key: "nachos", emoji: "🌮", title: "Nachos Jalapeño & Cheese" },
  { key: "soda", emoji: "🥤", title: "Băutură 0.5L" }
];

export function isKnownPromo(code) {
  return code === "FREEVIP2" || PERCENT_CODES.includes(code);
}

export function computeDiscount(promo, ticketsTotal, snacksTotal) {
  if (!promo) return 0;
  if (promo === "FREEVIP2") return Math.min(ticketsTotal, FREE_VIP_CAP);
  if (PERCENT_CODES.includes(promo)) {
    return Number(((ticketsTotal + snacksTotal) * PERCENT_DISCOUNT).toFixed(2));
  }
  return 0;
}

export function computeSnacksTotal(snacks) {
  return (
    snacks.popcorn * SNACKS_PRICES.popcorn +
    snacks.nachos * SNACKS_PRICES.nachos +
    snacks.soda * SNACKS_PRICES.soda
  );
}

export function describeSnacks(snacks) {
  const items = [];
  if (snacks.popcorn > 0) items.push(`${snacks.popcorn}x Popcorn`);
  if (snacks.nachos > 0) items.push(`${snacks.nachos}x Nachos`);
  if (snacks.soda > 0) items.push(`${snacks.soda}x Suc`);
  return items.length > 0 ? `Snacks: ${items.join(", ")}` : "Fără snacks-uri";
}
