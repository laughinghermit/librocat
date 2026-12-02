/**
 * The Library's tabs and pages (src/lib/library-tabs.ts,
 * src/lib/timeline.ts): which tab an address names, and how
 * the timeline numbers its pages across reads.
 */

import { describe, expect, test } from "vitest";
import { pagesAround, tabOf } from "../src/lib/library-tabs";
import { kindOf } from "../src/lib/review-groups";
import { nextFrom } from "../src/lib/timeline";

describe("the kind Needs you's address names", () => {
  test("?kind= in any case; anything else is all", () => {
    expect(kindOf("missing")).toBe("Missing");
    expect(kindOf(" Duplicates ")).toBe("Duplicates");
    expect(kindOf("nothing")).toBeUndefined();
    expect(kindOf(null)).toBeUndefined();
  });
});

describe("the tab an address names", () => {
  test("Needs you's page, Files by ?tab=, Concepts by its own address", () => {
    expect(tabOf("/dashboard/review", null, "concepts")).toBe("needs");
    expect(tabOf("/dashboard", "history", "needs")).toBe("history");
    expect(tabOf("/dashboard", "files", "needs")).toBe("files");
    expect(tabOf("/dashboard/concepts", "files", "needs")).toBe("files");
    expect(tabOf("/dashboard/concepts", null, "needs")).toBe("concepts");
    expect(tabOf("/dashboard/concepts/ops/deploy", null, "needs")).toBe("concepts");
    expect(tabOf("/dashboard", "concepts", "needs")).toBe("concepts");
  });

  test("/dashboard with no tab named opens on the one the screen picked", () => {
    expect(tabOf("/dashboard", null, "needs")).toBe("needs");
    expect(tabOf("/dashboard", null, "concepts")).toBe("concepts");
  });
});

describe("the timeline's pages", () => {
  test("a read of 100 rows is ten pages: the next read starts at the eleventh", () => {
    expect(nextFrom(1, 100)).toBe(11);
    expect(nextFrom(11, 99)).toBe(21);
    expect(nextFrom(1, 0)).toBe(2);
  });

  test("the first, the last, and the pages around the current one are numbered", () => {
    expect(pagesAround(1, 1)).toEqual([1]);
    expect(pagesAround(1, 5)).toEqual([1, 2, null, 5]);
    expect(pagesAround(4, 8)).toEqual([1, null, 3, 4, 5, null, 8]);
  });
});
