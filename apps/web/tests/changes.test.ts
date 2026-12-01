/**
 * Change requests (convex/changes.ts): when an approval is refused because
 * the concept moved on, the checks a write and a request share
 * (model.ts checkWrite), how a request stands for its agent, the line a
 * request shows on the shelf, the notice to Admins, and the change page's
 * line diff (@librocat/core/line-diff).
 */

import { lineDiff } from "@librocat/core/line-diff";
import { describe, expect, test } from "vitest";
import {
  checkNote,
  conflictOf,
  NOTE_MAX,
  reasonOf,
  renderNotice,
  standing,
} from "../convex/changes";
import { checkWrite, MAX_BODY_BYTES, MAX_LINKS } from "../convex/model";

describe("conflictOf", () => {
  test("an edit or a deletion applies only to the revision it was filed against", () => {
    expect(conflictOf({ kind: "edit", base: 3 }, 3)).toBeNull();
    expect(conflictOf({ kind: "edit", base: 3 }, 4)).toBe("changed");
    expect(conflictOf({ kind: "delete", base: 3 }, 4)).toBe("changed");
    expect(conflictOf({ kind: "edit", base: 3 }, null)).toBe("gone");
    expect(conflictOf({ kind: "delete", base: 1 }, null)).toBe("gone");
  });

  test("an add of a new id needs it still free; an add over a concept, its revision", () => {
    expect(conflictOf({ kind: "add" }, null)).toBeNull();
    expect(conflictOf({ kind: "add" }, 1)).toBe("taken");
    expect(conflictOf({ kind: "add", base: 2 }, 2)).toBeNull();
    expect(conflictOf({ kind: "add", base: 2 }, 3)).toBe("changed");
    expect(conflictOf({ kind: "add", base: 2 }, null)).toBe("gone");
  });
});

describe("checkWrite", () => {
  test("a good write passes and returns its links", () => {
    expect(checkWrite("a/b", { title: "B", body: "See [c](c.md)." })).toEqual(["a/c"]);
  });

  test("refuses secrets, an oversized body, a bad status or date, and too many links", () => {
    expect(() => checkWrite("a", { body: `key: ${"sk_live_"}${"a".repeat(24)}` })).toThrow(
      /never stores secrets/,
    );
    expect(() => checkWrite("a", { body: "x".repeat(MAX_BODY_BYTES + 1) })).toThrow(/over/);
    expect(() => checkWrite("a", { body: "", status: "final" })).toThrow(/invalid status/);
    expect(() => checkWrite("a", { body: "", stale_after: "soon" })).toThrow(/ISO date/);
    const many = Array.from({ length: MAX_LINKS + 1 }, (_, i) => `[n](n${i}.md)`).join(" ");
    expect(() => checkWrite("a", { body: many })).toThrow(/links to/);
  });

  test("a catalog record over its size is refused when it's known", () => {
    expect(() =>
      checkWrite("a", { body: "", frontmatter: { description: "d".repeat(20_000) } }),
    ).toThrow(/catalog record/);
  });
});

describe("what a request says", () => {
  test("its standing, for its agent", () => {
    expect(standing({ status: "open", userId: "u" })).toBe("waiting");
    expect(standing({ status: "approved", userId: "u", decidedBy: "a" })).toBe("approved");
    expect(standing({ status: "dismissed", userId: "u", decidedBy: "a" })).toBe("rejected");
    expect(standing({ status: "dismissed", userId: "u", decidedBy: "u" })).toBe("withdrawn");
  });

  test("its line on the shelf", () => {
    expect(reasonOf("add", "Cache TTL", {}, false)).toBe('Adds "Cache TTL".');
    expect(reasonOf("add", "Cache TTL", {}, true)).toBe('Rewrites "Cache TTL" in full.');
    expect(reasonOf("delete", "Cache TTL", {}, false)).toBe('Deletes "Cache TTL".');
    expect(reasonOf("edit", "Cache TTL", { body: "b", new_id: "x" }, false)).toBe(
      'Changes the body, id of "Cache TTL".',
    );
  });

  test("a rejection's reason is trimmed and capped", () => {
    expect(checkNote("  too long  ")).toBe("too long");
    expect(checkNote("   ")).toBeUndefined();
    expect(() => checkNote("x".repeat(NOTE_MAX + 1))).toThrow(/under/);
  });

  test("the notice to Admins names who asked, what, and where to decide", () => {
    const n = renderNotice({
      library: "Acme",
      who: "maya@acme.test",
      agent: "Claude Code",
      kind: "edit",
      title: "Cache TTL",
      url: "https://librocat.com/dashboard/libro/p1",
      unsubscribeUrl: "https://librocat.com/api/unsubscribe?m=1&t=2",
    });
    expect(n.subject).toBe("A change is waiting for your approval in Acme");
    expect(n.text).toContain(
      'maya@acme.test asked to change "Cache TTL" in Acme, through Claude Code.',
    );
    expect(n.text).toContain("https://librocat.com/dashboard/libro/p1");
    expect(n.text).not.toMatch(/Jev/);
  });
});

describe("lineDiff", () => {
  test("lines kept, removed, and added, in order", () => {
    expect(lineDiff("a\nb\nc", "a\nB\nc\nd")).toEqual([
      { op: "same", text: "a" },
      { op: "remove", text: "b" },
      { op: "add", text: "B" },
      { op: "same", text: "c" },
      { op: "add", text: "d" },
    ]);
  });

  test("a new body is all added; a deleted one all removed; the same, all kept", () => {
    expect(lineDiff("", "x\ny").map((l) => l.op)).toEqual(["add", "add"]);
    expect(lineDiff("x\ny", "").map((l) => l.op)).toEqual(["remove", "remove"]);
    expect(lineDiff("x\ny", "x\ny").map((l) => l.op)).toEqual(["same", "same"]);
    expect(lineDiff("", "")).toEqual([]);
  });

  test("a 16 KB body diffs quickly", () => {
    const before = Array.from({ length: 800 }, (_, i) => `line ${i}`).join("\n");
    const after = before.replace("line 400", "line four hundred").concat("\nlast");
    const t = Date.now();
    const d = lineDiff(before, after);
    expect(Date.now() - t).toBeLessThan(1_000);
    expect(d.filter((l) => l.op !== "same")).toEqual([
      { op: "remove", text: "line 400" },
      { op: "add", text: "line four hundred" },
      { op: "add", text: "last" },
    ]);
  });
});
