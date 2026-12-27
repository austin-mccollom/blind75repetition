/** Local calendar date as YYYY-MM-DD. */
export function todayLocal(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return todayLocal(dt);
}

/** Calendar days from `from` to `to` (exclusive of same day: Mon→Mon = 0). */
export function daysBetween(from: string, to: string): number {
  const a = parseLocalDate(from).getTime();
  const b = parseLocalDate(to).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

/** Days strictly after `from` and strictly before `to`. */
export function idleDaysBetween(from: string, to: string): number {
  const gap = daysBetween(from, to);
  return gap <= 1 ? 0 : gap - 1;
}
