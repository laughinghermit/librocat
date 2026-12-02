/**
 * Change requests (convex/changes.ts): when an approval is refused because
 * the concept moved on, the checks a write and a request share
 * (model.ts checkWrite), how a request stands for its agent, the line a
 * request shows on the shelf, the notice to Admins, and the change page's
 * line diff (@librocat/core/line-diff).
 */

import { lineDiff, wordDiff } from "@librocat/core/line-diff";
import { describe, expect, test } from "vitest";
import {
  ADMINS_DECIDE,
  APPROVERS_DECIDE,
  checkNote,
  checkTitle,
  conflictOf,
  mayApprove,
  movedOn,
  NOTE_MAX,
  noticeAt,
  OWN_ADMIN,
  OWN_EDITOR,
  reasonOf,
  renderDecision,
  renderNotice,
  requestState,
  standing,
  TITLE_MAX,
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

describe("who approves (mayApprove)", () => {
  const ask = (
    role: "admin" | "editor" | "reader" | null,
    mine: boolean,
    editors = false,
    admins = 2,
  ) => mayApprove({ role, isRequester: mine, editorApprovals: editors, admins });

  test("Admins approve others' requests; Readers and strangers never", () => {
    expect(ask("admin", false)).toBeNull();
    expect(ask("reader", false)).toBe(ADMINS_DECIDE);
    expect(ask(null, false)).toBe(ADMINS_DECIDE);
    expect(ask("reader", false, true)).toBe(APPROVERS_DECIDE);
  });

  test("Editors approve only when the library lets them, and never their own", () => {
    expect(ask("editor", false)).toBe(ADMINS_DECIDE);
    expect(ask("editor", false, true)).toBeNull();
    expect(ask("editor", true, true)).toBe(OWN_EDITOR);
  });

  test("an Admin approves their own only as the library's only Admin", () => {
    expect(ask("admin", true, false, 2)).toBe(OWN_ADMIN);
    expect(ask("admin", true, true, 3)).toBe(OWN_ADMIN);
    expect(ask("admin", true, false, 1)).toBeNull();
    expect(ask("admin", true, true, 1)).toBeNull();
  });
});

describe("the notice's throttle (noticeAt)", () => {
  const H = 3_600_000;
  test("the first goes now; the next an hour after the last; none while one is on its way", () => {
    expect(noticeAt(1_000)).toBe(1_000);
    expect(noticeAt(10 * H, 9.5 * H)).toBe(10.5 * H);
    expect(noticeAt(10 * H, 8 * H)).toBe(10 * H);
    expect(noticeAt(10 * H, 9.5 * H, 10.5 * H)).toBeNull();
    // A due time long past (its job lost): scheduled again.
    expect(noticeAt(10 * H, 7 * H, 8 * H)).toBe(10 * H);
  });
});

describe("a direct write's base (movedOn)", () => {
  test("only a base that differs from the concept's last write conflicts", () => {
    expect(movedOn(undefined, 5)).toBe(false);
    expect(movedOn(5, 5)).toBe(false);
    expect(movedOn(4, 5)).toBe(true);
    expect(movedOn(4, undefined)).toBe(false);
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
    expect(standing({ status: "open", userId: "u", state: "changes_requested" })).toBe(
      "changes_requested",
    );
    expect(standing({ status: "open", userId: "u", state: "out_of_date" })).toBe("out_of_date");
  });

  test("a request of several stands as its changes do", () => {
    const open = { status: "open" as const, userId: "u" };
    const ok = { status: "approved" as const, userId: "u", decidedBy: "a" };
    const no = { status: "dismissed" as const, userId: "u", decidedBy: "a" };
    const gone = { status: "dismissed" as const, userId: "u", decidedBy: "u" };
    expect(requestState([open, ok])).toBe("waiting");
    expect(requestState([open, { ...open, state: "out_of_date" as const }])).toBe("out_of_date");
    expect(
      requestState([
        { ...open, state: "out_of_date" as const },
        { ...open, state: "changes_requested" as const },
      ]),
    ).toBe("changes_requested");
    expect(requestState([ok, no])).toBe("approved");
    expect(requestState([no, gone])).toBe("rejected");
    expect(requestState([gone, gone])).toBe("withdrawn");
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

  test("the notice to those who approve says how many wait and the newest", () => {
    const n = renderNotice({
      library: "Acme",
      count: 3,
      titles: ["Document the cache", 'Adds "Cache TTL".'],
      url: "https://librocat.com/dashboard/review",
      unsubscribeUrl: "https://librocat.com/api/unsubscribe?m=1&t=2",
    });
    expect(n.subject).toBe("3 changes are waiting for your approval in Acme");
    expect(n.text).toContain("3 change requests wait for approval in Acme. The newest:");
    expect(n.text).toContain("- Document the cache");
    expect(n.text).toContain("at most once an hour");
    expect(n.text).not.toMatch(/Jev/);
    expect(
      renderNotice({ library: "Acme", count: 1, titles: ["x"], url: "u", unsubscribeUrl: "v" })
        .subject,
    ).toBe("A change is waiting for your approval in Acme");
  });

  test("the requester's email says the decision, with the note", () => {
    const base = {
      library: "Acme",
      title: "Document the cache",
      url: "https://librocat.com/dashboard/libro/r1",
      unsubscribeUrl: "https://librocat.com/api/unsubscribe?m=1&t=2",
    };
    expect(renderDecision({ ...base, decision: "approve" }).subject).toBe(
      "Your change was approved in Acme",
    );
    const back = renderDecision({ ...base, decision: "send_back", note: "Cite the RFC." });
    expect(back.subject).toBe("Your change was sent back in Acme");
    expect(back.text).toContain('"Document the cache" in Acme was sent back for changes.');
    expect(back.text).toContain("The note: Cite the RFC.");
    const no = renderDecision({ ...base, decision: "reject" });
    expect(no.text).toContain("was rejected.");
    expect(`${no.text}${back.text}`).not.toMatch(/Jev/);
  });

  test("a request's title is tidied and capped", () => {
    expect(checkTitle("  Document   the cache ")).toBe("Document the cache");
    expect(() => checkTitle("  ")).toThrow(/title/);
    expect(() => checkTitle("x".repeat(TITLE_MAX + 1))).toThrow(/at most/);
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

  test("words: a changed line marks its words kept and changed; unpaired lines stay whole", () => {
    const d = lineDiff(
      "a\nThe cache lives 60 seconds.\nc",
      "a\nThe cache lives 90 seconds.\nc\nd",
      {
        words: true,
      },
    );
    expect(d[1]).toEqual({
      op: "remove",
      text: "The cache lives 60 seconds.",
      words: [
        { op: "same", text: "The cache lives " },
        { op: "remove", text: "60" },
        { op: "same", text: " seconds." },
      ],
    });
    expect(d[2]?.words).toEqual([
      { op: "same", text: "The cache lives " },
      { op: "add", text: "90" },
      { op: "same", text: " seconds." },
    ]);
    expect(d[4]).toEqual({ op: "add", text: "d" });
    // Without `words`, as before.
    expect(lineDiff("x", "y")[0]).toEqual({ op: "remove", text: "x" });
  });

  test("wordDiff joins runs, and a line past the cap stays whole", () => {
    expect(wordDiff("one two", "one three four")).toEqual({
      before: [
        { op: "same", text: "one " },
        { op: "remove", text: "two" },
      ],
      after: [
        { op: "same", text: "one " },
        { op: "add", text: "three four" },
      ],
    });
    const long = "x ".repeat(1_500);
    expect(lineDiff(long, `${long}y`, { words: true })[0]?.words).toBeUndefined();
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
