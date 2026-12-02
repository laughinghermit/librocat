/**
 * How the Library's tabs group their rows (src/lib/groups.ts), what Needs
 * you approves together and says of an agent (src/lib/review-groups.ts),
 * and History's days (src/lib/timeline.ts dayOf).
 */

import { describe, expect, test } from "vitest";
import { DEFAULT_ROWS } from "../src/lib/fit";
import {
  ago,
  counted,
  fileKindWords,
  GROUP_MIN,
  groupRows,
  needsGroups,
  withGroup,
} from "../src/lib/groups";
import {
  ASK_WORDS,
  ASKS,
  agentLine,
  askOf,
  HEAVY_MAX,
  sureGroups,
  workedBy,
} from "../src/lib/review-groups";
import { dayOf } from "../src/lib/timeline";

describe("when a tab shows its groups", () => {
  test("more than one group, over more rows than a page", () => {
    expect(GROUP_MIN).toBe(DEFAULT_ROWS);
    expect(needsGroups(3, GROUP_MIN + 1)).toBe(true);
    // A short list stays a list: no click to reach its rows.
    expect(needsGroups(3, GROUP_MIN)).toBe(false);
    expect(needsGroups(2, 4)).toBe(false);
    // One group is no choice, however long.
    expect(needsGroups(1, 500)).toBe(false);
    expect(needsGroups(0, 0)).toBe(false);
  });
});

describe("rows under their groups", () => {
  const rows = [
    { id: 1, kind: "pdf", at: 30 },
    { id: 2, kind: "image", at: 20 },
    { id: 3, kind: "pdf", at: 40 },
  ];
  test("as first met, each with its rows and when one last changed", () => {
    const groups = groupRows(
      rows,
      (r) => r.kind,
      (r) => r.at,
    );
    expect(groups.map((g) => [g.key, g.rows.map((r) => r.id), g.at])).toEqual([
      ["pdf", [1, 3], 40],
      ["image", [2], 20],
    ]);
  });
  test("in the order named, the rest after", () => {
    const groups = groupRows(rows, (r) => r.kind, undefined, ["image"]);
    expect(groups.map((g) => g.key)).toEqual(["image", "pdf"]);
    expect(groups[0]?.at).toBeUndefined();
  });
  test("counts in words, and a kind of file as a group", () => {
    expect(counted(1, "file")).toBe("1 file");
    expect(counted(1200, "change")).toBe("1,200 changes");
    expect(fileKindWords("pdf")).toBe("PDFs");
    expect(fileKindWords("image")).toBe("Pictures");
    expect(fileKindWords("zine")).toBe("zine");
  });
});

describe("a group in the address", () => {
  test("opened and closed, its lists on their first page, the filters kept", () => {
    expect(withGroup("/dashboard?tab=files&fpage=3&kind=pdf", "image")).toBe(
      "/dashboard?tab=files&kind=pdf&group=image",
    );
    expect(withGroup("/dashboard/review?group=confirm&rpage=2&sort=oldest", null)).toBe(
      "/dashboard/review?sort=oldest",
    );
  });
});

describe("Needs you", () => {
  test("its groups, in order, each with its words", () => {
    expect(ASKS.map((a) => ASK_WORDS[a])).toEqual([
      "Approve changes",
      "Check merges",
      "Confirm",
      "Retire",
    ]);
    expect(askOf("confirm")).toBe("confirm");
    expect(askOf("pdf")).toBeUndefined();
    expect(askOf(null)).toBeUndefined();
  });
  const item = (id: string, kind: string, sure = true, route = "person") => ({
    id,
    kind,
    sure,
    route,
  });
  test("Approve all: two or more of one kind that Libro is sure of", () => {
    const groups = sureGroups([
      item("a", "date"),
      item("b", "date"),
      item("c", "date", false),
      item("d", "synonym"),
      item("e", "related"),
      item("f", "related"),
    ]);
    expect(groups).toEqual([
      { kind: "date", noun: "review dates", ids: ["a", "b"] },
      { kind: "related", noun: "see-also links", ids: ["e", "f"] },
    ]);
  });
  test("never a change request, a retiring, a concept past its date, or an agent's item", () => {
    expect(
      sureGroups([
        item("a", "add"),
        item("b", "add"),
        item("c", "deprecate"),
        item("d", "deprecate"),
        item("e", "stale"),
        item("f", "stale"),
        item("g", "supersede", true, "agent"),
        item("h", "supersede", true, "agent"),
      ]),
    ).toEqual([]);
  });
  test("what moves or rewrites concepts: at most twenty at once", () => {
    const many = Array.from({ length: 30 }, (_, i) => item(`s${i}`, "shelve"));
    expect(sureGroups(many)[0]?.ids).toHaveLength(HEAVY_MAX);
    const dates = Array.from({ length: 30 }, (_, i) => item(`d${i}`, "date"));
    expect(sureGroups(dates)[0]?.ids).toHaveLength(30);
  });
  test("which agent is on an item, or prepared it", () => {
    const now = 10 * 60 * 60_000;
    expect(workedBy({ taken: { client: "Claude Code", at: now - 60_000 } }, now)).toEqual({
      text: "Claude Code is on it",
    });
    // A claim holds an hour; then what was done stands.
    expect(
      workedBy(
        {
          taken: { client: "Claude Code", at: now - 2 * 60 * 60_000 },
          done_by: { client: "Codex", at: now - 60 * 60_000 },
        },
        now,
      ),
    ).toEqual({ text: "Codex prepared this", at: now - 60 * 60_000 });
    expect(workedBy({ done_by: { client: null, at: 5 } }, now)?.text).toBe(
      "An agent prepared this",
    );
    expect(workedBy({ taken: null, done_by: null }, now)).toBeNull();
    expect(workedBy({}, now)).toBeNull();
  });
  test("the one line for what waits for an agent", () => {
    expect(agentLine(4, true)).toEqual({
      line: "4 waiting for your agent",
      detail: "it picks them up next time it works",
    });
    expect(agentLine(1, true).detail).toBe("it picks it up next time it works");
    expect(agentLine(2, false)).toEqual({
      line: "2 waiting for an agent",
      detail: "none is connected yet",
    });
  });
  test("how long ago, short", () => {
    const now = 1_000_000_000;
    expect(ago(now - 20_000, now)).toBe("just now");
    expect(ago(now - 5 * 60_000, now)).toBe("5m ago");
    expect(ago(now - 2 * 60 * 60_000, now)).toBe("2h ago");
    expect(ago(now - 3 * 24 * 60 * 60_000, now)).toBe("3d ago");
    expect(ago(now + 5_000, now)).toBe("just now");
  });
});

describe("History's days", () => {
  const now = Date.UTC(2026, 11, 2, 15, 0);
  test("Today, Yesterday, then the date, each day its own key", () => {
    const today = dayOf(now - 60_000, now);
    const yesterday = dayOf(now - 24 * 60 * 60_000, now);
    const before = dayOf(Date.UTC(2026, 10, 28, 9, 0), now);
    expect([today.label, yesterday.label, before.label]).toEqual(["Today", "Yesterday", "Nov 28"]);
    expect(new Set([today.key, yesterday.key, before.key]).size).toBe(3);
    expect(dayOf(Date.UTC(2025, 9, 22), now).label).toBe("Oct 22, 2025");
  });
  test("a day is the viewer's: late evening in New York is still that day there", () => {
    const at = Date.UTC(2026, 11, 2, 3, 0);
    expect(dayOf(at, now, "UTC").label).toBe("Today");
    expect(dayOf(at, now, "America/New_York").label).toBe("Yesterday");
  });
});

describe("Files by kind and History by day, over the threshold", () => {
  const DAY = 86_400_000;
  const now = Date.UTC(2026, 11, 2, 12);

  test("more files than a page, of several kinds: one group a kind, each with its count", () => {
    const kinds = [
      "pdf",
      "pdf",
      "md",
      "image",
      "pdf",
      "md",
      "pdf",
      "docx",
      "pdf",
      "md",
      "image",
      "pdf",
    ];
    const files = kinds.map((group, i) => ({ id: `f${i}`, group }));
    const groups = groupRows(files, (f) => f.group);
    expect(needsGroups(groups.length, files.length)).toBe(true);
    expect(groups.map((g) => [fileKindWords(g.key), g.rows.length])).toEqual([
      ["PDFs", 6],
      ["Markdown", 3],
      ["Pictures", 2],
      ["Word documents", 1],
    ]);
    // Every file is in exactly one group.
    expect(groups.flatMap((g) => g.rows)).toHaveLength(files.length);
  });

  test("a page of files or fewer, or files of one kind, stay a plain list", () => {
    const few = ["pdf", "md", "image", "docx"].map((group) => ({ group }));
    expect(needsGroups(groupRows(few, (f) => f.group).length, few.length)).toBe(false);
    const alike = Array.from({ length: 30 }, () => ({ group: "pdf" }));
    expect(needsGroups(groupRows(alike, (f) => f.group).length, alike.length)).toBe(false);
  });

  test("thirty changes over four days group by day, newest first", () => {
    const changes = Array.from({ length: 30 }, (_, i) => ({ placedAt: now - (i % 4) * DAY - i }));
    const days = groupRows(
      changes,
      (r) => dayOf(r.placedAt, now, "UTC").key,
      (r) => r.placedAt,
    );
    expect(needsGroups(days.length, changes.length)).toBe(true);
    expect(days.map((d) => dayOf(d.at ?? now, now, "UTC").label)).toEqual([
      "Today",
      "Yesterday",
      "Nov 30",
      "Nov 29",
    ]);
    expect(days.map((d) => d.rows.length)).toEqual([8, 8, 7, 7]);
  });

  test("thirty changes written on one day are one day: the plain list", () => {
    const changes = Array.from({ length: 30 }, (_, i) => ({ placedAt: now - i * 60_000 }));
    const days = groupRows(changes, (r) => dayOf(r.placedAt, now, "UTC").key);
    expect(days).toHaveLength(1);
    expect(needsGroups(days.length, changes.length)).toBe(false);
  });
});
