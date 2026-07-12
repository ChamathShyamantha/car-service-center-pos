// Locale-aware formatting. Currency symbol comes from settings; default LKR.
// Kept dependency-free so it works in both server and client components.

let CURRENCY = "LKR";
let LOCALE = "en-LK";

export function configureFormat(currency?: string, locale?: string) {
  if (currency) CURRENCY = currency;
  if (locale) LOCALE = locale;
}

export function money(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  try {
    return new Intl.NumberFormat(LOCALE, {
      style: "currency",
      currency: CURRENCY,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(v);
  } catch {
    return v.toFixed(2);
  }
}

export function num(n: number | null | undefined, dp = 0): string {
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  }).format(Number(n ?? 0));
}

// Round to 2 dp to avoid floating point creep in money math
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function dateShort(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(LOCALE, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function dateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(LOCALE, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function timeAgo(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const secs = Math.floor((Date.now() - date.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, s] of units) {
    if (Math.abs(secs) >= s) return rtf.format(-Math.floor(secs / s), unit);
  }
  return "just now";
}
