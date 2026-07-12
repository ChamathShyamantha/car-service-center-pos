export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function daysAgo(n: number): Date {
  const d = startOfToday();
  d.setDate(d.getDate() - n);
  return d;
}

export function startOfMonth(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/** Array of the last `n` day-buckets: [{ label, start, end }] oldest→newest. */
export function lastNDays(n: number): { key: string; label: string; start: Date; end: Date }[] {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const start = daysAgo(i);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    out.push({
      key: start.toISOString().slice(0, 10),
      label: start.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      start,
      end,
    });
  }
  return out;
}
