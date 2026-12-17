import { MAX_SNACK_QTY, resolveSnack } from "./catalog";

export function addToCart(cart, item) {
  const key = resolveSnack(item)?.key;
  if (!key) return cart;
  return cart.some((c) => resolveSnack(c).key === key)
    ? cart.map((c) => (resolveSnack(c).key === key ? { ...c, qty: Math.min(MAX_SNACK_QTY, c.qty + 1) } : c))
    : [...cart, { ...item, qty: 1 }];
}

export function changeQty(cart, key, delta) {
  return cart
    .map((c) => (resolveSnack(c).key === key ? { ...c, qty: Math.min(MAX_SNACK_QTY, c.qty + delta) } : c))
    .filter((c) => c.qty > 0);
}
