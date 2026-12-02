import { describe, expect, test } from "vitest";
import { closeFolder, openFolder, revealWay, settleOpen } from "../src/lib/tree-open";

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

  test("the tree's own toggles keep the rule", () => {
    // The tree drops a parent alone: what's under it goes too.
    expect(settleOpen(["needs", "needs/confirm", "files"], ["needs/confirm", "files"])).toEqual([
      "files",
    ]);
    // Remembered from before the rule: nothing is open under a closed folder.
    expect(settleOpen([], ["concepts/api/auth", "concepts", "files/pdf"])).toEqual(["concepts"]);
    expect(settleOpen(["needs"], ["needs", "needs/retire"])).toEqual(["needs", "needs/retire"]);
  });
});
