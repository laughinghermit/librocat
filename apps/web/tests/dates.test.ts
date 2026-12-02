/**
 * The Library's Date filter (src/lib/dates.ts): what an address names, the
 * moments each choice covers where the viewer is, and its words on a chip.
 */

import { describe, expect, test } from "vitest";
import { dateQuery, dateRange, dateWords, inRange, parseDate } from "../src/lib/dates";

const read = (query: string) => {
  const params = new URLSearchParams(query);
  return (key: string) => params.get(key);
};

// Wednesday, Dec 2, 2026, 03:30 UTC: still Tuesday, Dec 1 in New York (UTC-5, tz 300).
const NOW = Date.UTC(2026, 11, 2, 3, 30);

describe("the address", () => {
  test("a preset, a custom range, and nothing", () => {
    expect(parseDate(read("when=week&tz=300"))).toEqual({ when: "week", tz: 300 });
    expect(parseDate(read("when=custom&since=2026-11-01&until=2026-11-30"))).toEqual({
      when: "custom",
      since: "2026-11-01",
      until: "2026-11-30",
      tz: 0,
    });
    expect(parseDate(read(""))).toBeNull();
    expect(parseDate(read("when=fortnight"))).toBeNull();
  });
  test("days with no `when` are still a range; a day that isn't one is dropped", () => {
    expect(parseDate(read("since=2026-11-01"))).toEqual({
      when: "custom",
      since: "2026-11-01",
      tz: 0,
    });
    expect(parseDate(read("when=custom&since=tomorrow&until=2026-13-45"))).toEqual({
      when: "custom",
      tz: 0,
    });
    expect(parseDate(read("when=today&tz=99999"))).toEqual({ when: "today", tz: 0 });
  });
  test("round trip", () => {
    for (const query of [
      "when=today",
      "when=year&tz=-120",
      "when=custom&since=2026-11-01&until=2026-11-30&tz=300",
      "when=custom&until=2026-11-30",
      "when=custom",
    ]) {
      expect(dateQuery(parseDate(read(query)))).toBe(query);
    }
    expect(dateQuery(null)).toBe("");
  });
});

describe("the moments a choice covers", () => {
  test("Today starts at the viewer's midnight", () => {
    expect(dateRange({ when: "today", tz: 0 }, NOW)).toEqual({ since: Date.UTC(2026, 11, 2) });
    // New York's Dec 1 starts at 05:00 UTC.
    expect(dateRange({ when: "today", tz: 300 }, NOW)).toEqual({ since: Date.UTC(2026, 11, 1, 5) });
  });
  test("This week is today and the six days before; a month and a year start on their first day", () => {
    expect(dateRange({ when: "week", tz: 0 }, NOW)).toEqual({ since: Date.UTC(2026, 10, 26) });
    expect(dateRange({ when: "month", tz: 0 }, NOW)).toEqual({ since: Date.UTC(2026, 11, 1) });
    // A day earlier, 03:30 UTC on Dec 1 is still November in New York.
    expect(dateRange({ when: "month", tz: 300 }, NOW - 86_400_000)).toEqual({
      since: Date.UTC(2026, 10, 1, 5),
    });
    expect(dateRange({ when: "year", tz: 0 }, NOW)).toEqual({ since: Date.UTC(2026, 0, 1) });
  });
  test("a custom range runs from the start of its first day to the end of its last", () => {
    expect(
      dateRange({ when: "custom", since: "2026-11-01", until: "2026-11-30", tz: 0 }, NOW),
    ).toEqual({ since: Date.UTC(2026, 10, 1), until: Date.UTC(2026, 11, 1) });
    expect(dateRange({ when: "custom", until: "2026-11-30", tz: -60 }, NOW)).toEqual({
      until: Date.UTC(2026, 10, 30, 23),
    });
    // No day yet: everything.
    expect(dateRange({ when: "custom", tz: 0 }, NOW)).toEqual({});
    expect(dateRange(null, NOW)).toEqual({});
  });
  test("`since` is in, `until` is out; a row with no moment is in only when nothing is asked", () => {
    const range = { since: 10, until: 20 };
    expect([9, 10, 19, 20].map((at) => inRange(at, range))).toEqual([false, true, true, false]);
    expect(inRange(undefined, range)).toBe(false);
    expect(inRange(undefined, {})).toBe(true);
  });
});

describe("a chip's words", () => {
  test("the preset's name, or the days", () => {
    expect(dateWords({ when: "week", tz: 0 })).toBe("This week");
    expect(dateWords({ when: "custom", since: "2026-11-01", until: "2026-11-30", tz: 0 })).toBe(
      "Nov 1, 2026 to Nov 30, 2026",
    );
    expect(dateWords({ when: "custom", since: "2026-11-01", tz: 0 })).toBe("Since Nov 1, 2026");
    expect(dateWords({ when: "custom", until: "2026-11-30", tz: 0 })).toBe("Until Nov 30, 2026");
  });
});
