/** 1 → "1 punct", 12 → "12 puncte", 150 → "150 de puncte" */
export function pointsText(n) {
  if (n === 1) return "1 punct";
  const tail = n % 100;
  return n === 0 || (tail >= 1 && tail <= 19) ? `${n} puncte` : `${n} de puncte`;
}

/** 52 → "52 RON", 46.75 → "46.75 RON" */
export const ron = (amount) => `${Number.isInteger(amount) ? amount : Number(amount).toFixed(2)} RON`;
