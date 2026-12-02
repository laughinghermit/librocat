/**
 * The main screen's timeline (src/lib/timeline.ts, convex/dashboard.ts):
 * rows under day headings, and who wrote each, in words.
 */

import { describe, expect, test } from "vitest";
import { whoLine } from "../convex/dashboard";
import { momentOf, plainStampOf, stampOf } from "../src/lib/timeline";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 1, 15);

describe("the timeline", () => {
  test("times are the viewer's zone's", () => {
    // 01:30 UTC on Dec 1 is still Nov 30 in New York.
    expect(stampOf(Date.UTC(2026, 11, 1, 1, 30), true, NOW, "America/New_York")).toBe("8:30 pm");
  });

  test("a row's stamp: its time today and yesterday, its date before", () => {
    expect(stampOf(NOW - DAY, true, NOW)).toBe("3:00 pm");
    expect(stampOf(NOW - 8 * DAY, false, NOW)).toBe("Nov 23, 2026");
    expect(stampOf(Date.UTC(2025, 9, 22), false, NOW)).toBe("Oct 22, 2025");
    // History: the day with the time, in the viewer's zone.
    expect(momentOf(NOW - DAY, NOW)).toBe("Nov 30, 2026, 3:00 pm");
    expect(momentOf(Date.UTC(2025, 9, 22, 9, 5), NOW)).toBe("Oct 22, 2025, 9:05 am");
  });

  test("with no heading over it, a row says its own day", () => {
    expect(plainStampOf(NOW - 60_000, NOW)).toBe("2:59 pm");
    expect(plainStampOf(NOW - DAY, NOW)).toBe("Nov 30, 2026");
    expect(plainStampOf(NOW - 3 * DAY, NOW)).toBe("Nov 28, 2026");
    expect(plainStampOf(Date.UTC(2025, 9, 22), NOW)).toBe("Oct 22, 2025");
    // 01:30 UTC on Dec 1 is still Nov 30 in New York: yesterday there at 3 pm UTC.
    expect(plainStampOf(Date.UTC(2026, 11, 1, 1, 30), NOW, "America/New_York")).toBe(
      "Nov 30, 2026",
    );
  });

  test("who wrote a concept: the person and the agent, either alone, or Libro", () => {
    expect(whoLine("Maya", "Claude Code", [])).toBe("Maya, Claude Code");
    expect(whoLine("Maya", null, [])).toBe("Maya");
    expect(whoLine(null, "Cursor", [])).toBe("Cursor");
    expect(whoLine(null, null, ["process:libro"])).toBe("Libro");
    expect(whoLine(null, null, [])).toBeNull();
  });
});
