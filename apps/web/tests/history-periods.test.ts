/** History's periods (src/lib/history-periods.ts): year, month, week and day, in the viewer's time. */
import { describe, expect, test } from "vitest";
import {
  dayAt,
  dayName,
  dayStartAt,
  isDay,
  mondayOf,
  periodAt,
  periodStartAt,
  spanCrumbs,
  spanKind,
  spanOf,
  spanOfValue,
  valueOfSpan,
  wayToPeriod,
  weekName,
  weekOf,
  weeksOf,
} from "../src/lib/history-periods";

const at = (iso: string) => Date.parse(iso);

describe("a moment's day, month and year", () => {
  test("in time zones either side of UTC", () => {
    // 2026-12-31 23:30 UTC: still the 31st in London, already 2027 in Tokyo, the 31st in New York.
    const m = at("2026-12-31T23:30:00Z");
    expect(periodAt(m, "day", 0)).toBe("2026-12-31");
    expect(periodAt(m, "year", -540)).toBe("2027"); // Tokyo, 9h ahead
    expect(periodAt(m, "month", -540)).toBe("2027-01");
    expect(periodAt(m, "day", 300)).toBe("2026-12-31"); // New York, 5h behind
    // 2027-01-01 03:00 UTC is still Dec 31 in New York.
    expect(periodAt(at("2027-01-01T03:00:00Z"), "year", 300)).toBe("2026");
  });

  test("a period begins where the viewer's day begins", () => {
    expect(periodStartAt("2026-12", 0)).toBe(at("2026-12-01T00:00:00Z"));
    expect(periodStartAt("2026", -540)).toBe(at("2025-12-31T15:00:00Z"));
    expect(periodStartAt("2026-03-01", 300)).toBe(at("2026-03-01T05:00:00Z"));
    // Every moment is at or after its own period's start and before the next.
    for (const tz of [-840, -540, -60, 0, 300, 600]) {
      const m = at("2026-03-01T04:59:00Z");
      for (const unit of ["year", "month", "day"] as const) {
        expect(periodStartAt(periodAt(m, unit, tz), tz)).toBeLessThanOrEqual(m);
      }
      expect(dayStartAt(dayAt(m, tz), tz) + 86_400_000).toBeGreaterThan(m);
    }
  });

  test("a daylight-saving change: one fixed offset, so no day is cut twice", () => {
    // Europe moves to summer time on 2026-03-29; the viewer's offset now is the one used.
    const before = at("2026-03-28T23:30:00Z");
    const after = at("2026-03-29T22:30:00Z");
    expect(dayAt(before, -120)).toBe("2026-03-29");
    expect(dayAt(after, -120)).toBe("2026-03-30");
    expect(dayAt(before, -60)).toBe("2026-03-29");
    expect(dayAt(after, -60)).toBe("2026-03-29");
    // A day is 24 hours long at either offset.
    expect(dayStartAt("2026-03-30", -120) - dayStartAt("2026-03-29", -120)).toBe(86_400_000);
  });
});

describe("weeks", () => {
  test("start on Monday (ISO), for everyone", () => {
    expect(mondayOf("2026-12-02")).toBe("2026-11-30");
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(mondayOf("2026-12-06")).toBe("2026-11-30"); // a Sunday
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });

  test("are clipped to their month, so a day is under one month", () => {
    expect(weekOf("2026-12-02")).toEqual({ start: "2026-12-01", end: "2026-12-06" });
    expect(weekOf("2026-11-30")).toEqual({ start: "2026-11-30", end: "2026-11-30" });
    expect(weekOf("2026-12-31")).toEqual({ start: "2026-12-28", end: "2026-12-31" });
    expect(weekOf("2027-01-01")).toEqual({ start: "2027-01-01", end: "2027-01-03" });
    expect(weekOf("2026-02-28")).toEqual({ start: "2026-02-23", end: "2026-02-28" });
  });

  test("are named by their dates; a week of one day is that day", () => {
    expect(weekName("2026-12-01", "2026-12-06")).toBe("Dec 1 – 6");
    expect(weekName("2026-11-30", "2026-11-30")).toBe("Nov 30");
    expect(dayName("2026-12-02")).toBe("Dec 2, 2026");
  });

  test("a month's days make its weeks, newest first", () => {
    expect(weeksOf(["2026-12-01", "2026-12-14", "2026-12-02", "2026-12-02"])).toEqual([
      { start: "2026-12-14", end: "2026-12-20", days: ["2026-12-14"] },
      { start: "2026-12-01", end: "2026-12-06", days: ["2026-12-02", "2026-12-01"] },
    ]);
  });
});

describe("spans and their addresses", () => {
  test("from and to are two days in order", () => {
    expect(spanOf("2026-12-01", "2026-12-06")).toEqual({ from: "2026-12-01", to: "2026-12-06" });
    expect(spanOf("2026-12-02", undefined)).toEqual({ from: "2026-12-02", to: "2026-12-02" });
    expect(spanOf("2026-12-06", "2026-12-01")).toBeUndefined();
    expect(spanOf("2026-02-30", "2026-03-01")).toBeUndefined();
    expect(spanOf(undefined, "2026-03-01")).toBeUndefined();
    expect(isDay("2026-13-01")).toBe(false);
  });

  test("a span is a year, a month, a week or a day, and the tree's value says which", () => {
    const cases = [
      [{ from: "2026-01-01", to: "2026-12-31" }, "year", "year:2026"],
      [{ from: "2026-02-01", to: "2026-02-28" }, "month", "month:2026-02"],
      [{ from: "2026-12-01", to: "2026-12-06" }, "week", "week:2026-12-01"],
      [{ from: "2026-11-30", to: "2026-11-30" }, "day", "day:2026-11-30"],
    ] as const;
    for (const [span, kind, value] of cases) {
      expect(spanKind(span)).toBe(kind);
      expect(valueOfSpan(span)).toBe(value);
      expect(spanOfValue(value)).toEqual(span);
    }
    expect(spanKind({ from: "2026-12-03", to: "2026-12-09" })).toBe("days");
    expect(valueOfSpan({ from: "2026-12-03", to: "2026-12-09" })).toBeUndefined();
  });

  test("the breadcrumb is the way down: History › 2026 › December › Dec 1 – 6 › Dec 2, 2026", () => {
    expect(spanCrumbs({ from: "2026-12-02", to: "2026-12-02" }).map((c) => c.label)).toEqual([
      "History",
      "2026",
      "December",
      "Dec 1 – 6",
      "Dec 2, 2026",
    ]);
    expect(spanCrumbs().map((c) => c.label)).toEqual(["History"]);
    expect(spanCrumbs({ from: "2026-11-01", to: "2026-11-30" }).map((c) => c.value)).toEqual([
      "history",
      "year:2026",
      "month:2026-11",
    ]);
    expect(wayToPeriod("day:2026-11-30")).toEqual([
      "history",
      "year:2026",
      "month:2026-11",
      "week:2026-11-30",
      "day:2026-11-30",
    ]);
  });
});
