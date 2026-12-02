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

/** A date is always written with its year ("Nov 28, 2026"): one rule everywhere (docs/design.md). */
const dateOf = (at: number, timeZone: string) =>
  new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone,
  });

/** A row's quiet stamp: "2:14 pm" when `recent`, else its date with its year ("Nov 28, 2026"). */
export function stampOf(at: number, recent: boolean, _now = Date.now(), timeZone = "UTC"): string {
  if (recent) {
    return new Date(at)
      .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone })
      .toLowerCase();
  }
  return dateOf(at, timeZone);
}

/**
 * A row's stamp where no day heading stands over it (a list that pages, a
 * shelf, a filtered list): "2:14 pm" today, else its date ("Dec 1, 2026"; never
 * "Yesterday": one rule everywhere, a time for today and a date before).
 */
export function plainStampOf(at: number, now = Date.now(), timeZone = "UTC"): string {
  const days = dayNumber(now, timeZone) - dayNumber(at, timeZone);
  return stampOf(at, days <= 0, now, timeZone);
}

/** A moment with its day and time, for History: "Nov 30, 2026, 2:14 pm". */
export function momentOf(at: number, now = Date.now(), timeZone = "UTC"): string {
  return `${dateOf(at, timeZone)}, ${stampOf(at, true, now, timeZone)}`;
}
