const MONTHS_RO = [
  "Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie",
  "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"
];
const DAYS_RO = ["Duminică", "Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă"];

export const SHOW_DURATION_MINUTES = 150;

export function buildFutureDates(refDate = new Date()) {
  const base = refDate instanceof Date && !Number.isNaN(refDate.getTime()) ? refDate : new Date();
  const dates = [];
  for (let i = 1; i <= 4; i++) {
    const future = new Date(base);
    future.setDate(base.getDate() + i);
    dates.push(
      `${DAYS_RO[future.getDay()]}, ${future.getDate()} ${MONTHS_RO[future.getMonth()]} ${future.getFullYear()}`
    );
  }
  return dates;
}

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
