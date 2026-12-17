import { DAYS_RO, addDays } from "./catalog";

const MONTHS_RO = [
  "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
  "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"
];

export const SHOW_DURATION_MINUTES = 150;

const MONTH_INDEX = Object.fromEntries(MONTHS_RO.map((name, i) => [name.toLowerCase(), i]));

export function parseRomanianDateTime(dateStr, timeStr, now = new Date()) {
  const raw = String(dateStr ?? "");
  const afterComma = raw.includes(",") ? raw.split(",").slice(1).join(",").trim() : raw.trim();
  const parts = afterComma.split(/\s+/);
  const day = parseInt(parts[0], 10) || now.getDate();
  const month = MONTH_INDEX[(parts[1] || "").toLowerCase()] ?? now.getMonth();
  const year = parseInt(parts[2], 10) || now.getFullYear();
  const [hours, minutes] = String(timeStr ?? "").split(":").map((n) => parseInt(n, 10) || 0);
  const startDate = new Date(year, month, day, hours, minutes);
  const endDate = new Date(startDate.getTime() + SHOW_DURATION_MINUTES * 60 * 1000);
  return { startDate, endDate };
}

export function dayLabel(iso, today) {
  if (iso === today) return "Azi";
  if (iso === addDays(today, 1)) return "Mâine";
  const d = new Date(`${iso}T00:00:00Z`);
  return `${DAYS_RO[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()}`;
}
