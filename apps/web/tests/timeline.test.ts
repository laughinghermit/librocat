/**
 * The main screen's timeline (src/lib/timeline.ts, convex/dashboard.ts):
 * rows under day headings, and who wrote each, in words.
 */

import { describe, expect, test } from "vitest";
import { whoLine } from "../convex/dashboard";
import { byDay, dayLabel } from "../src/lib/timeline";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 1, 15);

describe("the timeline", () => {
  test("a day is Today, Yesterday, or its date", () => {
    expect(dayLabel(NOW - 60_000, NOW)).toBe("Today");
    expect(dayLabel(NOW - DAY, NOW)).toBe("Yesterday");
    expect(dayLabel(NOW - 3 * DAY, NOW)).toBe("Nov 28");
  });

  test("rows in their order, one run a day; a search's rows have no day", () => {
    const rows = [NOW, NOW - 1000, NOW - DAY, NOW - 3 * DAY, NOW - 3 * DAY - 5];
    expect(byDay(rows, (r) => r, NOW).map((g) => [g.day, g.rows.length])).toEqual([
      ["Today", 2],
      ["Yesterday", 1],
      ["Nov 28", 2],
    ]);
    expect(byDay([1, 2], () => undefined, NOW)).toEqual([{ day: null, rows: [1, 2] }]);
  });

  test("who wrote a concept: the person and the agent, either alone, or Libro", () => {
    expect(whoLine("Maya", "Claude Code", [])).toBe("Maya, Claude Code");
    expect(whoLine("Maya", null, [])).toBe("Maya");
    expect(whoLine(null, "Cursor", [])).toBe("Cursor");
    expect(whoLine(null, null, ["process:libro"])).toBe("Libro");
    expect(whoLine(null, null, [])).toBeNull();
  });
});
