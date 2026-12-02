/**
 * The explorer's addresses and pure parts (src/lib/explorer.ts): where each
 * place lives, what an old link becomes, where an address sits in the tree,
 * a column's order, a day's name, and the map's layout.
 */

import { describe, expect, test } from "vitest";
import {
  ancestors,
  dayLabel,
  dirOf,
  edgeWidth,
  fileHref,
  folderHref,
  folderLabel,
  folderOfValue,
  hrefOf,
  legacyHref,
  MAP_BOX,
  mapLayout,
  needGroup,
  needSlug,
  needsHref,
  orderOf,
  placeOf,
  searchHref,
  sortOf,
  todayFor,
  tzOf,
  wayTo,
  withOrder,
} from "../src/lib/explorer";
import { ago, fileKindWords } from "../src/lib/groups";

describe("every place has one address", () => {
  test("folders, files, and the four roots", () => {
    expect(folderHref("")).toBe("/dashboard/concepts");
    expect(folderHref("deploys/run books")).toBe("/dashboard/folders/deploys/run%20books");
    expect(hrefOf({ root: "concepts", file: "deploys/rollback" })).toBe(
      "/dashboard/concepts/deploys/rollback",
    );
    expect(hrefOf({ root: "concepts", map: true })).toBe("/dashboard/concepts?view=map");
    expect(hrefOf({ root: "needs", group: "merges", item: "p1" })).toBe(
      "/dashboard/needs/merges/p1",
    );
    expect(hrefOf({ root: "files", kind: "pdf" })).toBe("/dashboard/files/pdf");
    expect(fileHref("s1")).toBe("/dashboard/files/all/s1");
    expect(fileHref("s1", "pdf", 3)).toBe("/dashboard/files/pdf/s1?part=3");
    expect(hrefOf({ root: "history", day: "2026-12-01", tz: 300 })).toBe(
      "/dashboard/history/2026-12-01?tz=300",
    );
    expect(searchHref("how do we deploy?")).toBe("/dashboard/search?q=how%20do%20we%20deploy%3F");
    expect(hrefOf({ root: "search", q: "x", ask: true })).toBe("/dashboard/search?q=x&ask=1");
  });

  test("Needs you's groups by their address", () => {
    expect(needSlug("approve_change")).toBe("approve");
    expect(needSlug("check_merge")).toBe("merges");
    expect(needGroup("retire")).toBe("retire");
    expect(needGroup("agent")).toBeUndefined();
    expect(needsHref()).toBe("/dashboard/needs");
  });

  test("a folder's path, its parts, and how its row is read", () => {
    expect(dirOf("deploys/runbooks/rollback")).toBe("deploys/runbooks");
    expect(dirOf("readme")).toBe("");
    expect(ancestors("a/b/c")).toEqual(["a", "a/b"]);
    expect(ancestors("a")).toEqual([]);
    expect(folderLabel("deploys", 18)).toBe("deploys, folder, 18 concepts");
    expect(folderLabel("PDFs", 1, "file")).toBe("PDFs, folder, 1 file");
  });
});

describe("where an address is in the tree", () => {
  test("a folder is itself; a concept is itself, under its folder", () => {
    expect(placeOf("/dashboard/folders/deploys/runbooks")).toEqual({
      root: "concepts",
      value: "concepts/deploys/runbooks",
    });
    expect(placeOf("/dashboard/concepts/deploys/rollback")).toEqual({
      root: "concepts",
      value: "concept:deploys/rollback",
      parent: "concepts/deploys",
    });
    expect(placeOf("/dashboard/concepts/readme")?.parent).toBe("concepts");
    expect(placeOf("/dashboard/concepts")?.value).toBe("concepts");
    expect(folderOfValue("concepts/deploys")).toBe("deploys");
    expect(folderOfValue("concepts")).toBe("");
    expect(folderOfValue("files/pdf")).toBeNull();
  });

  test("a file is under its kind, an item under its group, a day is a folder of History", () => {
    expect(placeOf("/dashboard/files/pdf/s1")).toEqual({
      root: "files",
      value: "file:s1",
      parent: "files/pdf",
    });
    expect(placeOf("/dashboard/files/all/s1")?.parent).toBe("files");
    expect(placeOf("/dashboard/files/pdf")?.value).toBe("files/pdf");
    expect(placeOf("/dashboard/needs/approve/p1")).toEqual({
      root: "needs",
      value: "need:p1",
      parent: "needs/approve",
    });
    expect(placeOf("/dashboard/needs/merges")?.value).toBe("needs/merges");
    expect(placeOf("/dashboard/needs")?.value).toBe("needs");
    expect(placeOf("/dashboard/history/2026-12-01")?.value).toBe("history/2026-12-01");
    expect(placeOf("/dashboard/history")?.value).toBe("history");
  });

  test("the way down to a folder opens every folder above it", () => {
    expect(wayTo("concepts/api/auth")).toEqual(["concepts", "concepts/api", "concepts/api/auth"]);
    expect(wayTo("needs/approve")).toEqual(["needs", "needs/approve"]);
    expect(wayTo("history")).toEqual(["history"]);
    expect(wayTo("concept:api/auth/keys")).toEqual([]);
  });

  test("the landing and Settings say nothing", () => {
    expect(placeOf("/dashboard")).toBeNull();
    expect(placeOf("/dashboard/settings")).toBeNull();
  });
});

describe("links from before the explorer", () => {
  test("Needs you and a change request", () => {
    expect(legacyHref("/dashboard/review")).toBe("/dashboard/needs");
    expect(legacyHref("/dashboard/review", { group: "check_merge" })).toBe(
      "/dashboard/needs/merges",
    );
    expect(legacyHref("/dashboard", { tab: "review" })).toBe("/dashboard/needs");
    expect(legacyHref("/dashboard/libro/abc")).toBe("/dashboard/needs/approve/abc");
    expect(legacyHref("/dashboard/libro")).toBe("/dashboard/needs");
  });

  test("files", () => {
    expect(legacyHref("/dashboard/sources/s1", { part: "2", back: "needs" })).toBe(
      "/dashboard/files/all/s1?part=2",
    );
    expect(legacyHref("/dashboard/sources")).toBe("/dashboard/files");
    expect(legacyHref("/dashboard", { tab: "files", group: "pdf" })).toBe("/dashboard/files/pdf");
  });

  test("tabs, shelves, views and a search; filters are dropped", () => {
    expect(legacyHref("/dashboard", { tab: "history" })).toBe("/dashboard/history");
    expect(legacyHref("/dashboard/concepts", { shelf: "deploys", kind: "note", who: "me" })).toBe(
      "/dashboard/folders/deploys",
    );
    expect(legacyHref("/dashboard/concepts", { shelf: "/" })).toBe("/dashboard/concepts");
    expect(legacyHref("/dashboard", { tab: "concepts" })).toBe("/dashboard/concepts");
    expect(legacyHref("/dashboard/concepts", { view: "recent" })).toBe("/dashboard/concepts");
    expect(legacyHref("/dashboard/concepts", { q: "deploy", tag: "x" })).toBe(
      "/dashboard/search?q=deploy",
    );
  });

  test("today's addresses stay", () => {
    expect(legacyHref("/dashboard")).toBeNull();
    expect(legacyHref("/dashboard/concepts", { sort: "name", view: "map" })).toBeNull();
    expect(legacyHref("/dashboard/concepts/deploys/rollback", { tab: "concepts" })).toBeNull();
  });
});

describe("a column's order", () => {
  test("newest first unless the address says", () => {
    expect(orderOf(undefined)).toBe("newest");
    expect(orderOf("name")).toBe("name");
    expect(orderOf("sideways")).toBe("newest");
  });

  test("Name sorts A to Z and back; Changed flips", () => {
    expect(sortOf("name", "newest")).toEqual({ next: "name", direction: null });
    expect(sortOf("name", "name")).toEqual({ next: "newest", direction: "ascending" });
    expect(sortOf("changed", "newest")).toEqual({ next: "oldest", direction: "descending" });
    expect(sortOf("changed", "oldest")).toEqual({ next: "newest", direction: "ascending" });
    expect(sortOf("changed", "name")).toEqual({ next: "newest", direction: null });
  });

  test("a new order starts from the first page", () => {
    expect(withOrder("/dashboard/folders/a?page=3&after=x&from=4", "name")).toBe(
      "/dashboard/folders/a?sort=name",
    );
    expect(withOrder("/dashboard/folders/a?sort=name", "newest")).toBe("/dashboard/folders/a");
  });
});

describe("History's days", () => {
  test("a day is its date, never Today or Yesterday", () => {
    expect(dayLabel("2026-12-02", "2026-12-02")).toBe("Dec 2");
    expect(dayLabel("2026-12-01", "2026-12-02")).toBe("Dec 1");
    expect(dayLabel("2026-11-28", "2026-12-02")).toBe("Nov 28");
    expect(dayLabel("2025-10-22", "2026-12-02")).toBe("Oct 22, 2025");
  });

  test("the viewer's day, minutes behind UTC", () => {
    const at = Date.UTC(2026, 11, 2, 1, 30);
    expect(todayFor(0, at)).toBe("2026-12-02");
    expect(todayFor(300, at)).toBe("2026-12-01");
    expect(tzOf("300")).toBe(300);
    expect(tzOf("-60")).toBe(-60);
    expect(tzOf("x")).toBe(0);
    expect(tzOf("99999")).toBe(0);
  });
});

describe("the map", () => {
  const nodes = [
    { path: "api", total: 20 },
    { path: "billing", total: 5 },
    { path: "deploys", total: 10 },
    { path: "oncall", total: 10 },
  ];
  const edges = [
    { from: "api", to: "billing", count: 4 },
    { from: "deploys", to: "oncall", count: 2 },
    { from: "api", to: "deploys", count: 1 },
  ];

  test("the same every time, whatever order the folders come in", () => {
    const a = mapLayout(nodes, edges);
    expect(mapLayout([...nodes].reverse(), [...edges].reverse())).toEqual(a);
    expect(a).toHaveLength(4);
  });

  test("the most connected folder in the middle, everything inside the box", () => {
    const placed = mapLayout(nodes, edges);
    expect(placed[0]).toMatchObject({ path: "api", x: MAP_BOX.width / 2, y: MAP_BOX.height / 2 });
    for (const p of placed) {
      expect(p.x - p.r).toBeGreaterThanOrEqual(0);
      expect(p.x + p.r).toBeLessThanOrEqual(MAP_BOX.width);
      expect(p.y - p.r).toBeGreaterThanOrEqual(0);
      expect(p.y + p.r + 24).toBeLessThanOrEqual(MAP_BOX.height);
    }
  });

  test("a bigger folder is a bigger circle, within bounds; none overlap", () => {
    const placed = mapLayout(nodes, edges);
    const r = (path: string) => placed.find((p) => p.path === path)?.r ?? 0;
    expect(r("api")).toBeGreaterThan(r("deploys"));
    expect(r("deploys")).toBeGreaterThan(r("billing"));
    expect(r("api") / r("billing")).toBeLessThan(3);
    for (const a of placed) {
      for (const b of placed) {
        if (a.path < b.path) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
      }
    }
  });

  test("many folders still fit, in two rings", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ path: `f${i}`, total: i + 1 }));
    const placed = mapLayout(many, []);
    expect(new Set(placed.map((p) => `${p.x}:${p.y}`)).size).toBe(30);
    expect(mapLayout([], [])).toEqual([]);
    expect(mapLayout([{ path: "a", total: 1 }], [])).toHaveLength(1);
  });

  test("a line's width follows its links, in three steps", () => {
    expect(edgeWidth(4, 4)).toBe(8);
    expect(edgeWidth(3, 4)).toBe(8);
    expect(edgeWidth(2, 4)).toBe(4);
    expect(edgeWidth(1, 4)).toBe(1.5);
    expect(edgeWidth(0, 4)).toBe(1.5);
  });
});

describe("small words", () => {
  test("how long ago, and a kind of file", () => {
    const now = Date.UTC(2026, 11, 2, 12);
    expect(ago(now - 30_000, now)).toBe("just now");
    expect(ago(now - 2 * 3_600_000, now)).toBe("2h ago");
    expect(fileKindWords("pdf")).toBe("PDFs");
    expect(fileKindWords("zzz")).toBe("zzz");
  });
});
