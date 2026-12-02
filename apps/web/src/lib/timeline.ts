/**
 * The main screen's timeline: its rows under a few headings. Pure.
 *
 * Today, Yesterday, then Earlier this week (the rest of the last 7 days),
 * then one heading a month ("November", "October 2025" with the year only
 * outside the current one). Days are counted in `timeZone`: the page
 * renders in UTC on the server and in the viewer's own zone once loaded
 * (concept-list.tsx useViewerZone), and the rows' times and dates follow
 * the same zone, so a heading and the time under it always agree.
 */

/**
 * Rows a page of the timeline holds, on every Library tab: about one screen,
 * read at a glance (docs/design.md); headings group each page's own.
 */
export const TIMELINE_PAGE = 10;

/**
 * The page number the next read starts at: a read's `rows` page on from
 * `from`, so the next read's first page follows its last. Pure.
 */
export const nextFrom = (from: number, rows: number) =>
  from + Math.max(1, Math.ceil(rows / TIMELINE_PAGE));

/** A calendar day in a zone, as a whole number (days since 1970-01-01 there). */
function dayNumber(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Math.floor(Date.UTC(n("year"), n("month") - 1, n("day")) / 86_400_000);
}

const yearOf = (at: number, timeZone: string) =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" }).format(at));

/** Which heading a row goes under, and whether it shows its time (else its date). */
export function groupOf(
  at: number,
  now = Date.now(),
  timeZone = "UTC",
): { label: string; recent: boolean } {
  const days = dayNumber(now, timeZone) - dayNumber(at, timeZone);
  if (days <= 0) return { label: "Today", recent: true };
  if (days === 1) return { label: "Yesterday", recent: true };
  if (days < 7) return { label: "Earlier this week", recent: false };
  const month = new Intl.DateTimeFormat("en-US", { timeZone, month: "long" }).format(at);
  const year = yearOf(at, timeZone);
  return {
    label: year === yearOf(now, timeZone) ? month : `${month} ${year}`,
    recent: false,
  };
}

/** A row's quiet stamp: "2:14 pm" today and yesterday, "Nov 28" (or "Oct 22, 2025") before. */
export function stampOf(at: number, recent: boolean, now = Date.now(), timeZone = "UTC"): string {
  if (recent) {
    return new Date(at)
      .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone })
      .toLowerCase();
  }
  const sameYear = yearOf(at, timeZone) === yearOf(now, timeZone);
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone,
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/**
 * Rows in their order, cut into runs under their heading; a row with no
 * date (a search's) goes in a run with none. Pure.
 */
export function byDay<T>(
  rows: T[],
  at: (row: T) => number | undefined,
  now = Date.now(),
  timeZone = "UTC",
): { day: string | null; recent: boolean; rows: T[] }[] {
  const out: { day: string | null; recent: boolean; rows: T[] }[] = [];
  for (const row of rows) {
    const when = at(row);
    const group = when === undefined ? null : groupOf(when, now, timeZone);
    const day = group?.label ?? null;
    const last = out.at(-1);
    if (last && last.day === day) last.rows.push(row);
    else out.push({ day, recent: group?.recent ?? false, rows: [row] });
  }
  return out;
}

/** A moment with its day and time, for History: "Nov 30, 2:14 pm" ("Oct 22, 2025, 2:14 pm" before this year). */
export function momentOf(at: number, now = Date.now(), timeZone = "UTC"): string {
  const sameYear = yearOf(at, timeZone) === yearOf(now, timeZone);
  const day = new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone,
    ...(sameYear ? {} : { year: "numeric" }),
  });
  return `${day}, ${stampOf(at, true, now, timeZone)}`;
}
