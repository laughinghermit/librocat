/**
 * The main screen's timeline (src/lib/timeline.ts, convex/dashboard.ts):
 * rows under day headings, and who wrote each, in words.
 */

import { describe, expect, test } from "vitest";
import { whoLine } from "../convex/dashboard";
import { byDay, groupOf, momentOf, plainStampOf, stampOf } from "../src/lib/timeline";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 1, 15);

describe("the timeline", () => {
  test("Today, Yesterday, Earlier this week, then a month (its year only outside this one)", () => {
    expect(groupOf(NOW - 60_000, NOW).label).toBe("Today");
    expect(groupOf(NOW - DAY, NOW).label).toBe("Yesterday");
    expect(groupOf(NOW - 3 * DAY, NOW).label).toBe("Earlier this week");
    expect(groupOf(NOW - 6 * DAY, NOW).label).toBe("Earlier this week");
    expect(groupOf(NOW - 8 * DAY, NOW).label).toBe("November");
    expect(groupOf(Date.UTC(2025, 9, 22), NOW).label).toBe("October 2025");
  });

  test("days are counted in the viewer's zone, as the times under them are", () => {
    // 01:30 UTC on Dec 1 is still Nov 30 in New York: Yesterday there, Today in UTC.
    const late = Date.UTC(2026, 11, 1, 1, 30);
    expect(groupOf(late, NOW, "UTC").label).toBe("Today");
    expect(groupOf(late, NOW, "America/New_York").label).toBe("Yesterday");
    expect(stampOf(late, true, NOW, "America/New_York")).toBe("8:30 pm");
  });

  test("a row's stamp: its time today and yesterday, its date before", () => {
    expect(stampOf(NOW - DAY, true, NOW)).toBe("3:00 pm");
    expect(stampOf(NOW - 8 * DAY, false, NOW)).toBe("Nov 23");
    expect(stampOf(Date.UTC(2025, 9, 22), false, NOW)).toBe("Oct 22, 2025");
    // History: the day with the time, in the viewer's zone.
    expect(momentOf(NOW - DAY, NOW)).toBe("Nov 30, 3:00 pm");
    expect(momentOf(Date.UTC(2025, 9, 22, 9, 5), NOW)).toBe("Oct 22, 2025, 9:05 am");
  });

  test("rows in their order, one run a heading; a search's rows have none", () => {
    const rows = [NOW, NOW - 1000, NOW - DAY, NOW - 3 * DAY, NOW - 4 * DAY, NOW - 9 * DAY];
    expect(byDay(rows, (r) => r, NOW).map((g) => [g.day, g.rows.length, g.recent])).toEqual([
      ["Today", 2, true],
      ["Yesterday", 1, true],
      ["Earlier this week", 2, false],
      ["November", 1, false],
    ]);
    expect(byDay([1, 2], () => undefined, NOW)).toEqual([
      { day: null, recent: false, rows: [1, 2] },
    ]);
  });

  test("with no heading over it, a row says its own day", () => {
    expect(plainStampOf(NOW - 60_000, NOW)).toBe("2:59 pm");
    expect(plainStampOf(NOW - DAY, NOW)).toBe("Yesterday");
    expect(plainStampOf(NOW - 3 * DAY, NOW)).toBe("Nov 28");
    expect(plainStampOf(Date.UTC(2025, 9, 22), NOW)).toBe("Oct 22, 2025");
    // 01:30 UTC on Dec 1 is still Nov 30 in New York: yesterday there at 3 pm UTC.
    expect(plainStampOf(Date.UTC(2026, 11, 1, 1, 30), NOW, "America/New_York")).toBe("Yesterday");
  });

  test("who wrote a concept: the person and the agent, either alone, or Libro", () => {
    expect(whoLine("Maya", "Claude Code", [])).toBe("Maya, Claude Code");
    expect(whoLine("Maya", null, [])).toBe("Maya");
    expect(whoLine(null, "Cursor", [])).toBe("Cursor");
    expect(whoLine(null, null, ["process:libro"])).toBe("Libro");
    expect(whoLine(null, null, [])).toBeNull();
  });
});
