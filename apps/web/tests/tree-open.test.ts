import { describe, expect, test } from "vitest";
import {
  closeFolder,
  decodeOpen,
  encodeOpen,
  OPEN_CAP,
  OPEN_COOKIE,
  openCookieLine,
  openCookieName,
  openFolder,
  PAINT_FOLDERS,
  paintPlan,
  rememberedOpen,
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

  test("with nothing remembered every folder is closed, the roots too", () => {
    expect(rememberedOpen(null)).toEqual([]);
    expect(rememberedOpen("concepts")).toEqual([]);
    // What the person left open comes back, held to the rule.
    expect(rememberedOpen(["concepts", "concepts/api", 7, "files/pdf"])).toEqual([
      "concepts",
      "concepts/api",
    ]);
    // A deep address opens the folders above it and nothing else.
    expect(revealWay(rememberedOpen(null), ["concepts", "concepts/deploys"])).toEqual([
      "concepts",
      "concepts/deploys",
    ]);
    // A newer name than the one roots opened themselves under: that state can't come back.
    expect(OPEN_COOKIE).toBe("librocat-open3");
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

describe("the cookie that remembers what's open", () => {
  test("encodes and decodes every value, whatever it holds", () => {
    const open = ["concepts", "concepts/api", "concepts/a,b c", "year:2026", "week:2026-11-30"];
    expect(decodeOpen(encodeOpen(open))).toEqual(open);
    expect(encodeOpen(["concepts/a,b"])).toBe("concepts%2Fa%2Cb");
  });
  test("keeps the newest OPEN_CAP, the oldest dropped", () => {
    const many = Array.from({ length: OPEN_CAP + 5 }, (_, i) => `concepts/f${i}`);
    const back = decodeOpen(encodeOpen(many));
    expect(back).toHaveLength(OPEN_CAP);
    expect(back[0]).toBe("concepts/f5");
    expect(back.at(-1)).toBe(`concepts/f${OPEN_CAP + 4}`);
  });
  test("a value that isn't ours reads as nothing, and the rest still comes back", () => {
    expect(decodeOpen(undefined)).toEqual([]);
    expect(decodeOpen("")).toEqual([]);
    expect(decodeOpen("concepts,%E0%A4%A,needs")).toEqual(["concepts", "needs"]);
  });
  test("decoded, it's held to the rule: nothing open under a closed folder", () => {
    expect(rememberedOpen(decodeOpen(encodeOpen(["concepts/api", "needs"])))).toEqual(["needs"]);
  });
  test("one cookie per library, for the dashboard only", () => {
    expect(openCookieName("k123")).toBe("librocat-open3.k123");
    expect(openCookieLine("k123", ["concepts"])).toBe(
      "librocat-open3.k123=concepts; Path=/dashboard; Max-Age=31536000; SameSite=Lax",
    );
  });
});

describe("what the server paints open", () => {
  test("the remembered opens and the way down to the address", () => {
    const plan = paintPlan(["concepts", "concepts/api", "files"], ["concepts", "concepts/deploys"]);
    expect(plan.open).toEqual(["concepts", "concepts/api", "files", "concepts/deploys"]);
    // The way first, then the remembered; the roots come with the tree itself.
    expect(plan.folders).toEqual(["deploys", "api"]);
    expect(plan.periods).toEqual([]);
  });
  test("reads at most PAINT_FOLDERS folders, the way and the shallowest first", () => {
    const deep = ["concepts", ...Array.from({ length: 20 }, (_, i) => `concepts/f${i}`)];
    const plan = paintPlan([...deep, "concepts/f0/x"], ["concepts", "concepts/f19"]);
    expect(plan.folders).toHaveLength(PAINT_FOLDERS);
    expect(plan.folders[0]).toBe("f19");
    expect(plan.folders).not.toContain("f0/x");
  });
  test("History's branches on the way are its periods", () => {
    const way = ["history", "year:2026", "month:2026-11", "week:2026-11-30"];
    expect(paintPlan([], way).periods).toEqual(way);
  });
});
