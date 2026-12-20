import { useEffect, useState } from "react";

/**
 * Today's date as "YYYY-MM-DD" in the device's own time zone, which is what a date input wants.
 * new Date().toISOString() gives the UTC date, which in the US evening is already tomorrow, so a
 * date picker with that as its minimum wouldn't let you pick tonight.
 */
export function localDay(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * localDay() for a date input's `min` in a client component. The server can't know the visitor's
 * time zone, so the first render has no minimum and the real one fills in right after it mounts.
 */
export function useLocalDay(): string | undefined {
  const [day, setDay] = useState<string>();
  useEffect(() => setDay(localDay()), []);
  return day;
}
