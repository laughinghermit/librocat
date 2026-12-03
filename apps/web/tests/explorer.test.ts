/**
 * The explorer's addresses and pure parts (src/lib/explorer.ts): where each
 * place lives, what an old link becomes, where an address sits in the tree,
 * a column's order, and a day's name.
 */

import { describe, expect, test } from "vitest";
import {
  ancestors,
  dayLabel,
  dirOf,
  fileHref,
  folderHref,
  folderLabel,
  folderOfValue,
  hrefOf,
  legacyHref,
  needGroup,
  needSlug,
  needsHref,
  orderOf,
  placeOf,
  searchHref,
  sortOf,
  todayFor,
  tzOf,
  wayAbove,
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
    expect(hrefOf({ root: "concepts", map: true })).toBe("/dashboard/concepts");
    expect(hrefOf({ root: "needs", group: "merges", item: "p1" })).toBe(
      "/dashboard/needs/merges/p1",
    );
    expect(hrefOf({ root: "files", kind: "pdf" })).toBe("/dashboard/files/pdf");
    expect(fileHref("s1")).toBe("/dashboard/files/all/s1");
    expect(fileHref("s 1", "pdf")).toBe("/dashboard/files/pdf/s%201");
    expect(hrefOf({ root: "history", day: "2026-12-01", tz: 300 })).toBe(
      "/dashboard/history?from=2026-12-01&to=2026-12-01&tz=300",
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
    // A concept in no folder is under Unfiled, the root's virtual last folder.
    expect(placeOf("/dashboard/concepts/readme")?.parent).toBe("concepts:unfiled");
    expect(placeOf("/dashboard/concepts")?.value).toBe("concepts");
    expect(folderOfValue("concepts/deploys")).toBe("deploys");
    expect(folderOfValue("concepts")).toBe("");
    expect(folderOfValue("files/pdf")).toBeNull();
  });

  test("a file is under its kind; an item's page marks its kind under Needs you", () => {
    expect(placeOf("/dashboard/files/pdf/s1")).toEqual({
      root: "files",
      value: "file:s1",
      parent: "files/pdf",
    });
    expect(placeOf("/dashboard/files/all/s1")?.parent).toBe("files");
    expect(placeOf("/dashboard/files/pdf")?.value).toBe("files/pdf");
    expect(placeOf("/dashboard/needs/approve/p1")).toEqual({
      root: "needs",
      value: "needs/approve",
      parent: "needs",
    });
    expect(placeOf("/dashboard/needs/merges/p2")?.value).toBe("needs/merges");
    expect(placeOf("/dashboard/needs/merges")?.value).toBe("needs");
    expect(placeOf("/dashboard/needs")?.value).toBe("needs");
    expect(placeOf("/dashboard/history/2026-12-01")).toEqual({
      root: "history",
      value: "day:2026-12-01",
      parent: "week:2026-12-01",
    });
    expect(placeOf("/dashboard/history")?.value).toBe("history");
  });

  test("the address's query marks what the pathname can't: a kind, a span", () => {
    const q = (s: string) => new URLSearchParams(s);
    expect(placeOf("/dashboard/needs", q("kind=merges"))).toEqual({
      root: "needs",
      value: "needs/merges",
      parent: "needs",
    });
    expect(placeOf("/dashboard/needs", q("kind=nope"))?.value).toBe("needs");
    expect(placeOf("/dashboard/history", q("from=2026-11-01&to=2026-11-30&tz=0"))).toEqual({
      root: "history",
      value: "month:2026-11",
    });
    expect(placeOf("/dashboard/history", q("from=2026-12-02&to=2026-12-02"))).toEqual({
      root: "history",
      value: "day:2026-12-02",
      parent: "week:2026-12-01",
    });
    // A run of days that is no period: History itself.
    expect(placeOf("/dashboard/history", q("from=2026-12-02&to=2026-12-03"))?.value).toBe(
      "history",
    );
    // The way down to each: what the server opens in its first paint.
    expect(wayAbove(placeOf("/dashboard/history", q("from=2026-12-02&to=2026-12-02")))).toEqual([
      "history",
      "year:2026",
      "month:2026-12",
      "week:2026-12-01",
    ]);
    expect(wayAbove(placeOf("/dashboard/folders/api/auth"))).toEqual(["concepts", "concepts/api"]);
    expect(wayAbove(placeOf("/dashboard/concepts/api/keys"))).toEqual(["concepts", "concepts/api"]);
  });

  test("the way down to a folder opens every folder above it", () => {
    expect(wayTo("concepts/api/auth")).toEqual(["concepts", "concepts/api", "concepts/api/auth"]);
    expect(wayTo("needs/approve")).toEqual(["needs", "needs/approve"]);
    expect(wayTo("history")).toEqual(["history"]);
    expect(wayTo("week:2026-12-01")).toEqual([
      "history",
      "year:2026",
      "month:2026-12",
      "week:2026-12-01",
    ]);
    expect(wayTo("month:2026-11")).toEqual(["history", "year:2026", "month:2026-11"]);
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
      "/dashboard/needs?kind=merges",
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
    expect(legacyHref("/dashboard/concepts", { sort: "name" })).toBeNull();
    // The map of folders is gone: its address is the list.
    expect(legacyHref("/dashboard/concepts", { view: "map" })).toBe("/dashboard/concepts");
    expect(legacyHref("/dashboard/concepts/deploys/rollback", { tab: "concepts" })).toBeNull();
  });
});

describe("a column's order", () => {
  test("A to Z unless the address says", () => {
    expect(orderOf(undefined)).toBe("title");
    expect(orderOf("name")).toBe("title");
    expect(orderOf("name-desc")).toBe("title-desc");
    expect(orderOf("newest")).toBe("newest");
    expect(orderOf("oldest")).toBe("oldest");
    expect(orderOf("sideways")).toBe("title");
  });

  test("Name flips A to Z and Z to A; Changed flips newest and oldest", () => {
    expect(sortOf("name", "title")).toEqual({ next: "title-desc", direction: "ascending" });
    expect(sortOf("name", "title-desc")).toEqual({ next: "title", direction: "descending" });
    expect(sortOf("name", "newest")).toEqual({ next: "title", direction: null });
    expect(sortOf("changed", "title")).toEqual({ next: "newest", direction: null });
    expect(sortOf("changed", "newest")).toEqual({ next: "oldest", direction: "descending" });
    expect(sortOf("changed", "oldest")).toEqual({ next: "newest", direction: "ascending" });
  });

  test("a new order starts from the first page", () => {
    expect(withOrder("/dashboard/folders/a?page=3&after=x&from=4", "newest")).toBe(
      "/dashboard/folders/a?sort=newest",
    );
    expect(withOrder("/dashboard/folders/a", "title-desc")).toBe(
      "/dashboard/folders/a?sort=name-desc",
    );
    expect(withOrder("/dashboard/folders/a?sort=newest", "title")).toBe("/dashboard/folders/a");
  });
});

describe("History's days", () => {
  test("a day is its date, never Today or Yesterday", () => {
    expect(dayLabel("2026-12-02", "2026-12-02")).toBe("Dec 2, 2026");
    expect(dayLabel("2026-12-01", "2026-12-02")).toBe("Dec 1, 2026");
    expect(dayLabel("2026-11-28", "2026-12-02")).toBe("Nov 28, 2026");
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

describe("small words", () => {
  test("how long ago, and a kind of file", () => {
    const now = Date.UTC(2026, 11, 2, 12);
    expect(ago(now - 30_000, now)).toBe("just now");
    expect(ago(now - 2 * 3_600_000, now)).toBe("2h ago");
    expect(fileKindWords("pdf")).toBe("PDFs");
    expect(fileKindWords("zzz")).toBe("zzz");
  });
});
