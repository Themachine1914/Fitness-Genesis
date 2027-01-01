import { PLAN } from "./plan";

const TZ = PLAN.timezone;

export function todayDate(now = new Date()): string {
  return formatInZone(now);
}

export function formatInZone(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${d}`;
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d + days);
  return new Date(utc).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export function weekdayMon0(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (js + 6) % 7;
}

export function startOfWeekMonday(isoDate: string): string {
  return addDays(isoDate, -weekdayMon0(isoDate));
}

export function isValidDate(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

export function formatEs(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-DO", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function planDayNumber(isoDate: string, startDate: string = PLAN.startDate): number {
  return daysBetween(startDate, isoDate) + 1;
}

export function clampDateToPlan(isoDate: string, startDate: string = PLAN.startDate, endDate: string = PLAN.endDate): string {
  if (isoDate < startDate) return startDate;
  if (isoDate > endDate) return endDate;
  return isoDate;
}

export function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * Postgres `date` columns come back from postgres.js as a `Date` at UTC midnight,
 * not as text. `String(date).slice(0, 10)` turns that into "Mon Nov 30", so always
 * normalize through here.
 */
export function isoDay(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return String(value ?? "").slice(0, 10);
}

/** Same idea for `timestamptz` columns: always hand back an ISO string. */
export function isoStamp(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  return value == null ? "" : String(value);
}
