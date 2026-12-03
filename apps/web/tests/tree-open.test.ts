import { describe, expect, test } from "vitest";
import {
  closeFolder,
  openFolder,
  PAINT_FOLDERS,
  paintPlan,
  revealWay,
  settleOpen,
} from "../src/lib/tree-open";

describe("the tree's open folders", () => {
  test("opening a folder opens it alone", () => {
    expect(openFolder([], "needs")).toEqual(["needs"]);
    expect(openFolder(["needs"], "needs/confirm")).toEqual(["needs", "needs/confirm"]);
    expect(openFolder(["needs"], "needs")).toEqual(["needs"]);
  });

  test("closing a folder forgets everything under it", () => {
    const open = ["needs", "needs/confirm", "concepts", "concepts/api", "concepts/api/auth"];
    expect(closeFolder(open, "needs")).toEqual(["concepts", "concepts/api", "concepts/api/auth"]);
    expect(closeFolder(open, "concepts/api")).toEqual(["needs", "needs/confirm", "concepts"]);
    // Opened again, it shows one level: Confirm is closed.
    expect(openFolder(closeFolder(open, "needs"), "needs")).not.toContain("needs/confirm");
    // A folder whose name starts the same is another folder.
    expect(closeFolder(["concepts/api", "concepts/api-v2"], "concepts/api")).toEqual([
      "concepts/api-v2",
    ]);
  });

  test("the way to the screen's place opens, and nothing beside it", () => {
    expect(revealWay(["files"], ["concepts", "concepts/deploys"])).toEqual([
      "files",
      "concepts",
      "concepts/deploys",
    ]);
    expect(revealWay(["concepts"], ["concepts"])).toEqual(["concepts"]);
  });

  test("a deep address opens the folders above it and nothing else", () => {
    expect(revealWay([], ["concepts", "concepts/deploys"])).toEqual([
      "concepts",
      "concepts/deploys",
    ]);
  });

  test("the tree's own toggles keep the rule", () => {
    // The tree drops a parent alone: what's under it goes too.
    expect(settleOpen(["needs", "needs/confirm", "files"], ["needs/confirm", "files"])).toEqual([
      "files",
    ]);
    // Nothing is open under a closed folder.
    expect(settleOpen([], ["concepts/api/auth", "concepts", "files/pdf"])).toEqual(["concepts"]);
    expect(settleOpen(["needs"], ["needs", "needs/retire"])).toEqual(["needs", "needs/retire"]);
  });
});

describe("what the server paints open", () => {
  test("the way down to the address, and nothing else", () => {
    const plan = paintPlan(["concepts", "concepts/deploys", "concepts/deploys/eu"]);
    expect(plan.open).toEqual(["concepts", "concepts/deploys", "concepts/deploys/eu"]);
    // The roots come with the tree itself.
    expect(plan.folders).toEqual(["deploys", "deploys/eu"]);
    expect(plan.periods).toEqual([]);
  });
  test("reads at most PAINT_FOLDERS folders, the shallowest first", () => {
    const way = [
      "concepts",
      ...Array.from({ length: 20 }, (_, i) => `concepts/${"f/".repeat(i)}f`),
    ];
    const plan = paintPlan(way);
    expect(plan.folders).toHaveLength(PAINT_FOLDERS);
    expect(plan.folders[0]).toBe("f");
  });
  test("History's branches on the way are its periods", () => {
    const way = ["history", "year:2026", "month:2026-11", "week:2026-11-30"];
    expect(paintPlan(way).periods).toEqual(way);
  });
});
