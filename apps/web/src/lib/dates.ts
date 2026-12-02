/**
 * The Library's Date filter, pure (date-filter.tsx draws it): one choice on
 * every tab. Today, This week (today and the six days before, as the
 * timeline counts a week), This month, This year, or a custom range of
 * days. In the address: `?when=week`, or `?when=custom&since=2026-11-01&until=2026-11-30`
 * (both days included; either may be left out), with `tz`, the viewer's
 * minutes behind UTC, so the server counts days as the viewer does.
 */

export const WHENS = ["today", "week", "month", "year"] as const;
export type Preset = (typeof WHENS)[number];

/** What's picked: a preset, or `custom` with the days it runs from and to (`YYYY-MM-DD`). */
export type DatePick =
  | { when: Preset; tz: number }
  | { when: "custom"; since?: string; until?: string; tz: number };

/** The presets' words, as the menu and a chip say them. */
export const WHEN_WORDS: Record<Preset, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  year: "This year",
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const dayOf = (value: string | null | undefined): string | undefined =>
  value && DAY.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00Z`)) ? value : undefined;

type Read = (key: string) => string | null | undefined;

/** The date an address names; null when none. A range with no `when` is still a range. */
export function parseDate(read: Read): DatePick | null {
  const when = read("when");
  const zone = Number(read("tz"));
  // Between UTC-14 and UTC+14, in minutes; anything else is UTC.
  const tz = Number.isInteger(zone) && Math.abs(zone) <= 840 ? zone : 0;
  if ((WHENS as readonly string[]).includes(when ?? "")) return { when: when as Preset, tz };
  const since = dayOf(read("since"));
  const until = dayOf(read("until"));
  if (when !== "custom" && !since && !until) return null;
  return { when: "custom", ...(since ? { since } : {}), ...(until ? { until } : {}), tz };
}

/** The date as the address carries it: `when=week&tz=300`; "" for none. */
export function dateQuery(pick: DatePick | null): string {
  if (!pick) return "";
  const parts = [`when=${pick.when}`];
  if (pick.when === "custom") {
    if (pick.since) parts.push(`since=${pick.since}`);
    if (pick.until) parts.push(`until=${pick.until}`);
  }
  if (pick.tz) parts.push(`tz=${pick.tz}`);
  return parts.join("&");
}

/** A moment range in ms: from `since` (included) to `until` (not included). */
export type Range = { since?: number; until?: number };

/**
 * The moments a pick covers, for a viewer `tz` minutes behind UTC
 * (`Date#getTimezoneOffset`): a preset runs from the start of its first day
 * with no end; a custom range from the start of `since` to the end of
 * `until`. A custom pick with no day yet covers everything. Pure.
 */
export function dateRange(pick: DatePick | null, now = Date.now()): Range {
  if (!pick) return {};
  const shift = pick.tz * 60_000;
  // The viewer's wall clock, read with UTC getters.
  const local = new Date(now - shift);
  const [y, m, d] = [local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()];
  const startOf = (day: string) => Date.parse(`${day}T00:00:00Z`) + shift;
  switch (pick.when) {
    case "today":
      return { since: Date.UTC(y, m, d) + shift };
    case "week":
      return { since: Date.UTC(y, m, d - 6) + shift };
    case "month":
      return { since: Date.UTC(y, m, 1) + shift };
    case "year":
      return { since: Date.UTC(y, 0, 1) + shift };
    default:
      return {
        ...(pick.since ? { since: startOf(pick.since) } : {}),
        ...(pick.until ? { until: startOf(pick.until) + DAY_MS } : {}),
      };
  }
}

/** Whether `at` falls in a range; a row with no moment is in only when nothing is asked. */
export const inRange = (at: number | undefined, { since, until }: Range) =>
  since === undefined && until === undefined
    ? true
    : at !== undefined &&
      (since === undefined || at >= since) &&
      (until === undefined || at < until);

const short = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** A pick in words, for its chip: "This week", "Nov 1, 2026 to Nov 30, 2026", "Since Nov 1, 2026". */
export function dateWords(pick: DatePick): string {
  if (pick.when !== "custom") return WHEN_WORDS[pick.when];
  if (pick.since && pick.until) return `${short(pick.since)} to ${short(pick.until)}`;
  if (pick.since) return `Since ${short(pick.since)}`;
  if (pick.until) return `Until ${short(pick.until)}`;
  return "Custom dates";
}
