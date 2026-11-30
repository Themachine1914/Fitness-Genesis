import { formatInZone, isValidDate } from "./dates";

function r2(n: number) {
  return Math.round(n * 100) / 100;
}

function asText(value: unknown): string | undefined {
  if (value == null || value === "") return undefined;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : undefined;
  if (typeof value === "boolean") return undefined;
  const s = String(value).trim();
  return s || undefined;
}

/** First finite number in a Shortcuts/Health string. Accepts comma decimals and strips units. */
export function looseNum(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  const s = asText(value);
  if (!s) return undefined;
  const normalized = s
    .replace(/\u00a0/g, " ")
    .replace(/(\d),(\d)/g, "$1.$2");
  const m = normalized.match(/-?\d+(?:\.\d+)?/);
  if (!m) return undefined;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : undefined;
}

export function parseHeartRate(value: unknown): number | undefined {
  const n = looseNum(value);
  if (n == null || n <= 0 || n > 250) return undefined;
  return Math.round(n);
}

export function parseEnergyKcal(value: unknown): number | undefined {
  const s = asText(value);
  const n = looseNum(value);
  if (n == null || n < 0) return undefined;
  if (s && /\bkj\b|kilojoul/i.test(s)) return Math.round(n / 4.184);
  return Math.round(n);
}

export function parseDistanceKm(value: unknown): number | undefined {
  const s = asText(value)?.toLowerCase().replace(/\u00a0/g, " ");
  const n = looseNum(value);
  if (n == null || n < 0) return undefined;
  if (s && /\bmi\b|millas?|miles?\b/.test(s)) return r2(n * 1.609344);
  if (s && /(^|[^\w])m(etros?)?\b/.test(s) && !/\bkm\b|kil[oó]metr/i.test(s) && !/\bmin/.test(s) && !/\bmi\b/.test(s)) {
    return r2(n / 1000);
  }
  return r2(n);
}

/** Minutes. Understands '48 min', '1 h 5 min', '0:48:12', and unitless seconds > 600. */
export function parseDurationMin(value: unknown): number | undefined {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return undefined;
    if (value > 600) return r2(value / 60);
    return r2(value);
  }
  const raw = asText(value);
  if (!raw) return undefined;
  const s = raw.toLowerCase().replace(/\u00a0/g, " ").replace(/(\d),(\d)/g, "$1.$2").trim();

  const clock = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (clock) {
    const a = Number(clock[1]);
    const b = Number(clock[2]);
    const c = clock[3] != null ? Number(clock[3]) : null;
    if (c != null) return r2(a * 60 + b + c / 60);
    if (a <= 9) return r2(a * 60 + b);
    return r2(a + b / 60);
  }

  const hours = Number(s.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hora|horas)\b/)?.[1] ?? 0);
  const mins = Number(s.match(/(\d+(?:\.\d+)?)\s*(?:min|mins|minuto|minutos)\b/)?.[1] ?? 0);
  const secs = Number(
    s.match(/(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seg|segs|segundo|segundos)\b(?!\s*min)/)?.[1] ?? 0,
  );
  if (hours || mins || secs) return r2(hours * 60 + mins + secs / 60);

  const n = looseNum(s);
  if (n == null || n < 0) return undefined;
  if (/\b(s|sec|seg|segundo)/i.test(s) && !/\bmin/.test(s)) return r2(n / 60);
  if (n > 600) return r2(n / 60);
  return r2(n);
}

const MONTHS: Record<string, number> = {
  ene: 1,
  enero: 1,
  jan: 1,
  january: 1,
  feb: 2,
  febrero: 2,
  february: 2,
  mar: 3,
  marzo: 3,
  march: 3,
  abr: 4,
  abril: 4,
  apr: 4,
  april: 4,
  may: 5,
  mayo: 5,
  jun: 6,
  junio: 6,
  june: 6,
  jul: 7,
  julio: 7,
  july: 7,
  ago: 8,
  agosto: 8,
  aug: 8,
  august: 8,
  sep: 9,
  set: 9,
  sept: 9,
  septiembre: 9,
  setiembre: 9,
  september: 9,
  oct: 10,
  octubre: 10,
  october: 10,
  nov: 11,
  noviembre: 11,
  november: 11,
  dic: 12,
  diciembre: 12,
  dec: 12,
  december: 12,
};

/** Calendar date in America/Santo_Domingo. ISO, YYYY-MM-DD, or '30 nov 2026, 5:32 a. m.'. */
export function parseFlexibleDate(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return formatInZone(value);
  const s = asText(value);
  if (!s) return undefined;
  if (isValidDate(s.slice(0, 10)) && /^\d{4}-\d{2}-\d{2}/.test(s)) {
    if (/T|\d{2}:\d{2}/.test(s) && s.length > 10) {
      const d = new Date(s);
      if (!Number.isNaN(d.getTime())) return formatInZone(d);
    }
    return s.slice(0, 10);
  }
  const iso = Date.parse(s);
  if (!Number.isNaN(iso) && /\d{4}/.test(s) && /T|-|\//.test(s) && !/[a-záéíóúñ]/i.test(s.split(",")[0] ?? s)) {
    return formatInZone(new Date(iso));
  }
  const compact = s
    .toLowerCase()
    .replace(/\u00a0/g, " ")
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
  const m = compact.match(
    /(\d{1,2})\s*(?:de\s+)?([a-záéíóúñ]+)\.?\s*(?:de\s+)?(\d{4})/i,
  );
  if (m) {
    const month = MONTHS[m[2].normalize("NFD").replace(/\p{M}/gu, "")];
    const day = Number(m[1]);
    const year = Number(m[3]);
    if (month && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  return undefined;
}

export function lowerRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k.toLowerCase()] = v;
  }
  return out;
}

export function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    const v = obj[key];
    if (v != null && v !== "") return v;
  }
  return undefined;
}

export function asList(value: unknown): unknown[] {
  if (value == null || value === "") return [];
  return Array.isArray(value) ? value : [value];
}
