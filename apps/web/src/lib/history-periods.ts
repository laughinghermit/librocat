/**
 * History's periods (docs/design.md, "History"): a library's changes filed
 * by year, month, week and day, as the explorer's tree lists them and its
 * pane narrows to them. Pure, no React and no request, so Convex imports it
 * too (convex/explorer.ts historyPeriods).
 *
 * One rule for everyone: weeks start on Monday (ISO), and a week is shown
 * under a month clipped to that month, so a day is never under two months
 * (Mon Nov 30 2026 is "Nov 30" under November; Dec 1 to 6 are "Dec 1 – 6"
 * under December). Days are the viewer's own: `tz` is their minutes behind
 * UTC (Date#getTimezoneOffset, the address's `?tz=`), one fixed offset, so
 * a change made before a daylight-saving switch is filed by today's offset.
 *
 * Keys: a year "2026", a month "2026-12", a day "2026-12-02"; a week is
 * named by its first day shown under its month. The tree's values put the
 * level in front: `year:2026`, `month:2026-12`, `week:2026-12-01`,
 * `day:2026-12-02`.
 */

export const DAY_MS = 86_400_000;

export type Unit = "year" | "month" | "day";

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether `s` is a real day, "YYYY-MM-DD". */
export function isDay(s: string | undefined): s is string {
  const m = s ? DAY_RE.exec(s) : null;
  if (!m) return false;
  const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(at).toISOString().slice(0, 10) === s;
}

/** A day's midnight, as if in UTC (its calendar arithmetic, no zone). */
const utcOf = (day: string) => Date.parse(`${day}T00:00:00Z`);
const dayAtUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The day `n` days after `day` (before, when negative). */
export const addDays = (day: string, n: number) => dayAtUtc(utcOf(day) + n * DAY_MS);

/** The day a moment falls on for someone `tz` minutes behind UTC. */
export const dayAt = (at: number, tz = 0) => dayAtUtc(at - tz * 60_000);

/** When `day` begins for someone `tz` minutes behind UTC, in ms. */
export const dayStartAt = (day: string, tz = 0) => utcOf(day) + tz * 60_000;

/** The year, month or day a moment falls in, as its key. */
export function periodAt(at: number, unit: Unit, tz = 0): string {
  const day = dayAt(at, tz);
  return unit === "year" ? day.slice(0, 4) : unit === "month" ? day.slice(0, 7) : day;
}

/** A period's first day. */
export const firstDay = (key: string) =>
  key.length === 4 ? `${key}-01-01` : key.length === 7 ? `${key}-01` : key;

/** A period's last day. */
export function lastDay(key: string): string {
  if (key.length === 4) return `${key}-12-31`;
  if (key.length === 7) {
    const [y, m] = key.split("-").map(Number) as [number, number];
    return dayAtUtc(Date.UTC(y, m, 0));
  }
  return key;
}

/** When a period begins for the viewer, in ms: where the next older one ends. */
export const periodStartAt = (key: string, tz = 0) => dayStartAt(firstDay(key), tz);

/** The Monday of the ISO week `day` is in. */
export function mondayOf(day: string): string {
  const wd = new Date(utcOf(day)).getUTCDay(); // 0 Sunday
  return addDays(day, -((wd + 6) % 7));
}

/** The week `day` is in, clipped to its month: its first and last day. */
export function weekOf(day: string): { start: string; end: string } {
  const month = day.slice(0, 7);
  const monday = mondayOf(day);
  const sunday = addDays(monday, 6);
  const start = monday.slice(0, 7) === month ? monday : firstDay(month);
  const end = sunday.slice(0, 7) === month ? sunday : lastDay(month);
  return { start, end };
}

/** A month's weeks that hold any of `days` (days of that month), newest first, each with its days newest first. */
export function weeksOf(days: string[]): { start: string; end: string; days: string[] }[] {
  const by = new Map<string, { start: string; end: string; days: string[] }>();
  for (const d of [...new Set(days)].sort().reverse()) {
    const w = weekOf(d);
    const had = by.get(w.start);
    if (had) had.days.push(d);
    else by.set(w.start, { ...w, days: [d] });
  }
  return [...by.values()].sort((a, b) => (a.start < b.start ? 1 : -1));
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const short = (day: string) =>
  `${MONTHS[Number(day.slice(5, 7)) - 1]?.slice(0, 3)} ${Number(day.slice(8))}`;

/** A month's name: "December". */
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1] ?? month;

/** A day, as History names it: "Dec 2, 2026". */
export const dayName = (day: string) => `${short(day)}, ${day.slice(0, 4)}`;

/** A week, by its dates: "Dec 1 – 6"; a week of one day (a month's first or last) is that day: "Nov 30". */
export const weekName = (start: string, end: string) =>
  start === end ? short(start) : `${short(start)} – ${Number(end.slice(8))}`;

/** The span a History address narrows to, inclusive. */
export type Span = { from: string; to: string };

/** What a span is: a year, a month, a week (within one month), a day, or any other run of days. */
export function spanKind(s: Span): "year" | "month" | "week" | "day" | "days" {
  if (s.from === s.to) return "day";
  if (s.from.endsWith("-01-01") && s.to === `${s.from.slice(0, 4)}-12-31`) return "year";
  if (s.from.endsWith("-01") && s.to === lastDay(s.from.slice(0, 7))) return "month";
  const w = weekOf(s.from);
  if (w.start === s.from && w.end === s.to) return "week";
  return "days";
}

/** `?from=` and `?to=` as a span, or none when they aren't two days in order (at most a year apart is not asked). */
export function spanOf(from: string | undefined, to: string | undefined): Span | undefined {
  if (!isDay(from)) return undefined;
  const end = to === undefined ? from : to;
  if (!isDay(end) || end < from) return undefined;
  return { from, to: end };
}

/** A tree value's span: `year:2026`, `month:2026-12`, `week:2026-12-01`, `day:2026-12-02`. */
export function spanOfValue(value: string): Span | undefined {
  const [level, key = ""] = value.split(":");
  if (level === "year" && /^\d{4}$/.test(key)) return { from: firstDay(key), to: lastDay(key) };
  if (level === "month" && /^\d{4}-\d{2}$/.test(key) && isDay(`${key}-01`))
    return { from: firstDay(key), to: lastDay(key) };
  if (level === "week" && isDay(key)) return { from: key, to: weekOf(key).end };
  if (level === "day" && isDay(key)) return { from: key, to: key };
  return undefined;
}

/** The tree's value for a span: its own level, or none for a run that is no period. */
export function valueOfSpan(s: Span): string | undefined {
  const kind = spanKind(s);
  if (kind === "year") return `year:${s.from.slice(0, 4)}`;
  if (kind === "month") return `month:${s.from.slice(0, 7)}`;
  if (kind === "week") return `week:${s.from}`;
  if (kind === "day") return `day:${s.from}`;
  return undefined;
}

/** The periods above a day, top first, as tree values: History, its year, its month, its week. */
export const valuesAbove = (day: string) => [
  "history",
  `year:${day.slice(0, 4)}`,
  `month:${day.slice(0, 7)}`,
  `week:${weekOf(day).start}`,
];

/** The way down to a period's value, itself last: `history`, `year:2026`, … */
export function wayToPeriod(value: string): string[] {
  const s = spanOfValue(value);
  if (!s) return value === "history" ? ["history"] : [];
  const way = valuesAbove(s.from);
  const level = value.split(":")[0];
  const n = level === "year" ? 2 : level === "month" ? 3 : 4;
  return level === "day" ? [...way, value] : way.slice(0, n);
}

/** One step of a span's breadcrumb: its words, and its span (none: History itself). */
export type SpanCrumb = { label: string; span?: Span; value: string };

/** The breadcrumb down to a span: History › 2026 › December › Dec 1 – 6 › Dec 2, 2026. */
export function spanCrumbs(s?: Span): SpanCrumb[] {
  const top: SpanCrumb = { label: "History", value: "history" };
  if (!s) return [top];
  const kind = spanKind(s);
  if (kind === "days")
    return [top, { label: `${dayName(s.from)} – ${dayName(s.to)}`, span: s, value: "" }];
  const year = s.from.slice(0, 4);
  const month = s.from.slice(0, 7);
  const out: SpanCrumb[] = [
    top,
    { label: year, span: spanOfValue(`year:${year}`), value: `year:${year}` },
  ];
  if (kind === "year") return out;
  out.push({
    label: monthName(month),
    span: spanOfValue(`month:${month}`),
    value: `month:${month}`,
  });
  if (kind === "month") return out;
  const w = weekOf(s.from);
  out.push({
    label: weekName(w.start, w.end),
    span: { from: w.start, to: w.end },
    value: `week:${w.start}`,
  });
  if (kind === "week") return out;
  out.push({ label: dayName(s.from), span: s, value: `day:${s.from}` });
  return out;
}

/** The level a span's pane lists under it in the tree: a year its months, a month its weeks and days. */
export const unitUnder = (s?: Span): Unit | undefined => {
  if (!s) return "year";
  const kind = spanKind(s);
  return kind === "year" ? "month" : kind === "month" ? "day" : undefined;
};

/**
 * One period under another, as both the tree and the pane list it: its
 * tree value, its name and its spoken label, its span, and whether it's a
 * day (the leaf that holds changes; the others are folders).
 */
export type PeriodChild = { value: string; name: string; label: string; span: Span; day: boolean };

/**
 * The periods directly under `span` (none: History itself), newest first,
 * from the keys a read found (convex/explorer.ts historyFolder and
 * historyPeriods, history-periods' `Unit` of them): History's years, a
 * year's months, a month's weeks (from its days), a week's days. The one
 * list the tree's children and the pane's rows both come from (the
 * timeline's order, the documented exception to A to Z). Pure.
 */
export function periodChildren(span: Span | undefined, keys: string[]): PeriodChild[] {
  const kind = span ? spanKind(span) : "history";
  const newest = [...new Set(keys)].sort().reverse();
  if (kind === "history") {
    return newest.map((y) => ({
      value: `year:${y}`,
      name: y,
      label: y,
      span: { from: firstDay(y), to: lastDay(y) },
      day: false,
    }));
  }
  if (kind === "year") {
    return newest.map((m) => ({
      value: `month:${m}`,
      name: monthName(m),
      label: `${monthName(m)} ${m.slice(0, 4)}`,
      span: { from: firstDay(m), to: lastDay(m) },
      day: false,
    }));
  }
  if (kind === "month") {
    return weeksOf(newest).map((w) => {
      const name = weekName(w.start, w.end);
      return {
        value: `week:${w.start}`,
        name,
        label: `Week of ${name}, ${w.start.slice(0, 4)}`,
        span: { from: w.start, to: w.end },
        day: false,
      };
    });
  }
  if (kind === "week" && span) {
    return newest
      .filter((d) => d >= span.from && d <= span.to)
      .map((d) => ({
        value: `day:${d}`,
        name: dayName(d),
        label: dayName(d),
        span: { from: d, to: d },
        day: true,
      }));
  }
  return [];
}

/**
 * The period a History address shows: the span itself when it's History,
 * a year, a month, a week or a day; a run of days that is none of them
 * falls back to the smallest period that holds it (its week, month or
 * year), else History (undefined). Pure.
 */
export function nearestPeriod(span: Span | undefined): Span | undefined {
  if (!span || spanKind(span) !== "days") return span;
  const w = weekOf(span.from);
  if (span.to <= w.end) return { from: w.start, to: w.end };
  const month = span.from.slice(0, 7);
  if (span.to.slice(0, 7) === month) return { from: firstDay(month), to: lastDay(month) };
  const year = span.from.slice(0, 4);
  if (span.to.slice(0, 4) === year) return { from: firstDay(year), to: lastDay(year) };
  return undefined;
}
