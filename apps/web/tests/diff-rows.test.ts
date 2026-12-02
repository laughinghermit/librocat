import type { DiffLine } from "@librocat/core/line-diff";
import { describe, expect, test } from "vitest";
import { foldSame, markCode, splitRows } from "../src/lib/diff-rows";

const line = (op: DiffLine["op"], text: string): DiffLine => ({ op, text });

describe("a diff, side by side", () => {
  test("a changed line sits opposite its replacement; what's left over, opposite nothing", () => {
    const rows = splitRows([
      line("same", "a"),
      line("remove", "b"),
      line("remove", "c"),
      line("add", "B"),
      line("same", "d"),
      line("add", "e"),
    ]);
    expect(rows.map((r) => [r.left?.text ?? null, r.right?.text ?? null])).toEqual([
      ["a", "a"],
      ["b", "B"],
      ["c", null],
      ["d", "d"],
      [null, "e"],
    ]);
  });

  test("unchanged runs away from a change fold", () => {
    const items = ["s", "s", "s", "s", "x", "s", "s", "s", "s"];
    const out = foldSame(items, (v) => v === "s", 1);
    expect(out).toEqual([{ fold: ["s", "s", "s"] }, "s", "x", "s", { fold: ["s", "s", "s"] }]);
  });

  test("a line in a fenced block is code, each side by its own fences", () => {
    const marked = markCode([
      line("same", "Text"),
      line("add", "```sh"),
      line("add", "pnpm dev"),
      line("add", "```"),
      line("same", "More text"),
    ]);
    expect(marked.map((l) => l.code)).toEqual([false, true, true, true, false]);
  });
});
