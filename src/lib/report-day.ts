/**
 * Days for the daily report (/api/report-stats). A day is the owner's local day in America/Chicago,
 * so "Dec 12" runs from Chicago midnight to Chicago midnight, whatever daylight saving is doing.
 */
const ZONE = "America/Chicago";

/** Minutes Chicago is ahead of UTC at this instant (negative: -360 in winter, -300 in summer). */
function offsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const local = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((local - at.getTime()) / 60_000);
}

/** Chicago midnight at the start of a YYYY-MM-DD day, as a Date. */
function chicagoMidnight(day: string): Date {
  const guess = new Date(`${day}T00:00:00Z`);
  const first = new Date(guess.getTime() - offsetMinutes(guess) * 60_000);
  return new Date(guess.getTime() - offsetMinutes(first) * 60_000);
}

export const isDay = (day: unknown): day is string =>
  typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`));

/** The UTC instants a Chicago day starts and ends at. */
export function chicagoWindow(day: string): { start: string; end: string } {
  const next = new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return { start: chicagoMidnight(day).toISOString(), end: chicagoMidnight(next).toISOString() };
}

/** Yesterday in Chicago, as YYYY-MM-DD. */
export function chicagoYesterday(now = new Date()): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

/** Count labels, biggest first. A missing label counts as "direct". */
export function countBy(labels: (string | null | undefined)[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const label of labels) out[label || "direct"] = (out[label || "direct"] ?? 0) + 1;
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
}

/** True only when the header is exactly `Bearer <secret>`. Fails closed when no secret is set. */
export function bearerMatches(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !header) return false;
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
