/**
 * The Library tabs' one filter shape (src/lib/filters.ts): OR within a
 * section, AND across, nothing picked is all; the address round trip; and
 * older single-value links.
 */

import { describe, expect, test } from "vitest";
import {
  applySelection,
  conceptKinds,
  conceptType,
  type Facets,
  NONE,
  optionsOf,
  parseSelection,
  type Selection,
  selectionQuery,
  shownOptions,
  toggle,
  whoValues,
  withSelection,
} from "../src/lib/filters";

type Row = { id: number; kind: string; who: string };
const rows: Row[] = [
  { id: 1, kind: "pdf", who: "Maya, Claude Code" },
  { id: 2, kind: "picture", who: "Maya" },
  { id: 3, kind: "pdf", who: "Sam, Codex" },
  { id: 4, kind: "web page", who: "" },
];
const facets: Facets<Row> = { kind: (r) => [r.kind], who: (r) => whoValues(r.who) };
const ids = (sel: Partial<Selection>) =>
  applySelection(rows, { ...NONE, ...sel }, facets).map((r) => r.id);

describe("applying a selection", () => {
  test("nothing picked is all", () => {
    expect(ids({})).toEqual([1, 2, 3, 4]);
  });
  test("within a section, any of the values (OR)", () => {
    expect(ids({ kind: ["pdf"] })).toEqual([1, 3]);
    expect(ids({ kind: ["pdf", "picture"] })).toEqual([1, 2, 3]);
    expect(ids({ who: ["Claude Code", "Codex"] })).toEqual([1, 3]);
  });
  test("across sections, all of them (AND)", () => {
    expect(ids({ kind: ["pdf"], who: ["Maya"] })).toEqual([1]);
    expect(ids({ kind: ["picture"], who: ["Codex"] })).toEqual([]);
  });
  test("values match in any case; a row with no who is out once Who is picked", () => {
    expect(ids({ kind: ["PDF"], who: ["maya"] })).toEqual([1]);
    expect(ids({ who: ["Maya", "Sam"] })).not.toContain(4);
  });
  test("a section the tab doesn't have is ignored", () => {
    expect(applySelection(rows, { ...NONE, who: ["Maya"] }, { kind: facets.kind })).toHaveLength(4);
  });
});

describe("the address", () => {
  test("round trip: kind=a,b&who=x&sort=oldest", () => {
    const sel: Selection = {
      kind: ["missing", "changes"],
      who: ["Maya", "Claude Code"],
      shelf: [],
      date: null,
      oldest: true,
    };
    const query = selectionQuery(sel);
    expect(query).toBe("kind=missing,changes&who=Maya,Claude%20Code&sort=oldest");
    expect(parseSelection(new URLSearchParams(query))).toEqual(sel);
    expect(selectionQuery(NONE)).toBe("");
    expect(parseSelection(new URLSearchParams(""))).toEqual(NONE);
  });
  test("a server page's searchParams read the same", () => {
    expect(parseSelection({ kind: "pdf, picture,pdf", sort: "oldest" })).toEqual({
      kind: ["pdf", "picture"],
      who: [],
      shelf: [],
      date: null,
      oldest: true,
    });
  });
  test("the date rides with the sections, and a new selection replaces it", () => {
    const sel: Selection = { ...NONE, kind: ["pdf"], date: { when: "week", tz: 300 } };
    expect(selectionQuery(sel)).toBe("kind=pdf&when=week&tz=300");
    expect(parseSelection(new URLSearchParams(selectionQuery(sel)))).toEqual(sel);
    expect(withSelection("/dashboard?tab=files&when=custom&since=2026-11-01&tz=60", NONE)).toBe(
      "/dashboard?tab=files",
    );
  });
  test("a date keeps the rows of its days, by each row's moment", () => {
    const now = Date.UTC(2026, 11, 2, 12);
    const dated = [
      { id: 1, at: now - 3_600_000 },
      { id: 2, at: now - 3 * 86_400_000 },
      { id: 3, at: now - 40 * 86_400_000 },
    ];
    const kept = (when: "today" | "week" | "year") =>
      applySelection(dated, { ...NONE, date: { when, tz: 0 } }, { at: (r) => r.at }, now).map(
        (r) => r.id,
      );
    expect(kept("today")).toEqual([1]);
    expect(kept("week")).toEqual([1, 2]);
    expect(kept("year")).toEqual([1, 2, 3]);
    // A tab whose rows carry no moment isn't narrowed by a date.
    expect(
      applySelection(dated, { ...NONE, date: { when: "today", tz: 0 } }, {}, now),
    ).toHaveLength(3);
  });
  test("a new selection keeps the tab, drops the page and an old type", () => {
    expect(
      withSelection("/dashboard?tab=files&fpage=3&kind=pdf", { ...NONE, kind: ["pdf", "picture"] }),
    ).toBe("/dashboard?tab=files&kind=pdf,picture");
    expect(withSelection("/dashboard/concepts?type=Decision&rpage=2", NONE)).toBe(
      "/dashboard/concepts",
    );
    expect(withSelection("/dashboard/review?sort=oldest", { ...NONE, oldest: true })).toBe(
      "/dashboard/review?sort=oldest",
    );
  });
});

describe("older links", () => {
  test("Needs you's one ?kind= still filters", () => {
    expect(parseSelection(new URLSearchParams("kind=Missing")).kind).toEqual(["missing"]);
  });
  test("Concepts' ?type=Decision is a kind, and one type goes to the server", () => {
    expect(conceptKinds(new URLSearchParams("type=Decision"))).toEqual(["decision"]);
    expect(conceptKinds({ kind: "note", type: "Decision" })).toEqual(["note", "decision"]);
    expect(conceptType(["decision"])).toBe("Decision");
    expect(conceptType(["note"])).toBe("Note");
    // Both types, or none, are all: no type for the server.
    expect(conceptType(["note", "decision"])).toBeUndefined();
    expect(conceptType([])).toBeUndefined();
    expect(conceptKinds({ kind: "pdf" })).toEqual([]);
  });
});

describe("a section's options", () => {
  test("each value with its count, most first; one picked with no rows stays at 0", () => {
    const opts = optionsOf(rows, (r) => whoValues(r.who), ["Ada"]);
    expect(opts[0]).toEqual({ value: "Maya", label: "Maya", count: 2 });
    expect(opts.find((o) => o.value === "Ada")?.count).toBe(0);
    expect(shownOptions(opts, []).some((o) => o.value === "Ada")).toBe(false);
    expect(shownOptions(opts, ["Ada"]).some((o) => o.value === "Ada")).toBe(true);
  });
  test("ticking adds, ticking again takes away", () => {
    expect(toggle(["pdf"], "picture")).toEqual(["pdf", "picture"]);
    expect(toggle(["pdf", "picture"], "PDF")).toEqual(["picture"]);
  });
});
