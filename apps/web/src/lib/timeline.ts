/** The main screen's timeline: its rows under day headings. Pure. */

import { shortDate } from "./utils";

const DAY = 86_400_000;

/** "Today", "Yesterday", or "Nov 28" (days in UTC, as shortDate). Pure. */
export function dayLabel(at: number, now = Date.now()): string {
  const days = Math.floor(now / DAY) - Math.floor(at / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return shortDate(at);
}

/**
 * Rows in their order, cut into runs of one day each, each run under its
 * day's heading; a row with no date (a search's) goes in a run with none. Pure.
 */
export function byDay<T>(
  rows: T[],
  at: (row: T) => number | undefined,
  now = Date.now(),
): { day: string | null; rows: T[] }[] {
  const out: { day: string | null; rows: T[] }[] = [];
  for (const row of rows) {
    const when = at(row);
    const day = when === undefined ? null : dayLabel(when, now);
    const last = out.at(-1);
    if (last && last.day === day) last.rows.push(row);
    else out.push({ day, rows: [row] });
  }
  return out;
}
