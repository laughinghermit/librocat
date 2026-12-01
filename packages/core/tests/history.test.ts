/**
 * What a revision changed (`@librocat/core/history`): the dashboard's
 * History and `get_concept`'s `changed` both read it.
 */

import { describe, expect, test } from "vitest";
import {
  changeDetail,
  changeSummary,
  phraseOf,
  revisionChanges,
  type Snapshot,
  sentenceOf,
  unifiedDiff,
} from "../src/history.ts";
import { lineDiff } from "../src/line-diff.ts";

const snap = (over: Partial<Snapshot> & { fm?: Record<string, unknown> } = {}): Snapshot => ({
  cid: over.cid ?? "billing/refunds",
  kind: over.kind ?? "update",
  frontmatter: over.fm ?? { type: "Note", title: "Refunds", tags: ["billing"] },
  body: over.body ?? "Refunds take 5 days.\nAsk support.",
});

describe("revisionChanges", () => {
  test("the first version created the concept, with nothing to compare", () => {
    const c = revisionChanges(null, snap({ kind: "create" }));
    expect(c.previous).toBe("none");
    expect(c.fields).toEqual([]);
    expect(c.body).toBeNull();
    expect(phraseOf(c)).toBe("created this concept");
  });

  test("fields changed, from and to, in a fixed order", () => {
    const before = snap();
    const after = snap({
      fm: {
        type: "Decision",
        title: "Refund policy",
        tags: ["billing", "support"],
        stale_after: "2027-03-01",
        sources: [{ resource: "src/refunds.ts" }],
        status: "draft",
        cataloged: { tags: "selected" },
      },
    });
    const c = revisionChanges(before, after);
    expect(c.fields).toEqual([
      { field: "title", from: "Refunds", to: "Refund policy" },
      { field: "type", from: "Note", to: "Decision" },
      { field: "status", from: "stable", to: "draft" },
      { field: "tags", from: ["billing"], to: ["billing", "support"] },
      { field: "stale_after", from: null, to: "2027-03-01" },
      { field: "sources", from: null, to: ["src/refunds.ts"] },
    ]);
    expect(c.body).toBeNull();
    expect(phraseOf(c)).toBe("updated the title, type, status, tags, review date and sources");
  });

  test("the body as removed and added lines, counted", () => {
    const c = revisionChanges(
      snap(),
      snap({ body: "Refunds take 10 days.\nAsk support.\nSee [policy](policy.md)." }),
    );
    expect(c.body?.filter((l) => l.op !== "same")).toEqual([
      { op: "remove", text: "Refunds take 5 days." },
      { op: "add", text: "Refunds take 10 days." },
      { op: "add", text: "See [policy](policy.md)." },
    ]);
    expect([c.added, c.removed]).toEqual([2, 1]);
    expect(phraseOf(c)).toBe("updated the body");
  });

  test("the body with the tags reads as one phrase", () => {
    const c = revisionChanges(
      snap(),
      snap({ body: "New.", fm: { type: "Note", title: "Refunds", tags: ["money"] } }),
    );
    expect(phraseOf(c)).toBe("updated the body and tags");
    expect(changeSummary(c)).toEqual({
      summary: "updated the body and tags",
      fields: ["tags", "body"],
      lines: { added: 1, removed: 2 },
    });
  });

  test("a rename shows the old and the new id", () => {
    const c = revisionChanges(snap(), snap({ cid: "payments/refunds", kind: "rename" }));
    expect(c.fields).toEqual([{ field: "id", from: "billing/refunds", to: "payments/refunds" }]);
    expect(phraseOf(c)).toBe("renamed it from billing/refunds to payments/refunds");
  });

  test("Libro's cataloging says what it filled in", () => {
    const c = revisionChanges(
      snap({ fm: { type: "Note", title: "Refunds" } }),
      snap({
        kind: "index",
        fm: {
          type: "Note",
          title: "Refunds",
          description: "How long a refund takes.",
          tags: ["billing"],
          cataloged: { description: "transcribed", tags: "selected" },
        },
      }),
    );
    expect(phraseOf(c)).toBe("filled in the description and tags");
    expect(sentenceOf({ libro: true }, phraseOf(c))).toBe(
      "Libro filled in the description and tags.",
    );
  });

  test("a version whose predecessor isn't kept says so and guesses nothing", () => {
    const c = revisionChanges(null, snap());
    expect(c.previous).toBe("missing");
    expect(c.fields).toEqual([]);
    expect(phraseOf(c)).toBe("changed it");
    expect(changeSummary(c)).toEqual({
      summary: "changed it",
      fields: [],
      previous: "not recorded",
    });
  });

  test("a check that it still holds, and keys outside the standard ones", () => {
    const c = revisionChanges(
      snap(),
      snap({
        fm: {
          type: "Note",
          title: "Refunds",
          tags: ["billing"],
          verified: [{ by: "Claude Code", at: "2026-11-30T10:00:00.000Z" }],
          supersededBy: "billing/refunds-v2",
        },
      }),
    );
    expect(c.fields.map((f) => f.field)).toEqual(["superseded_by", "verified"]);
    expect(phraseOf(c)).toBe("checked it still holds and updated what replaces it");
  });
});

describe("sentenceOf", () => {
  test("the person with their agent, either alone, or Libro", () => {
    expect(sentenceOf({ person: "Maya", agent: "Claude Code" }, "updated the body")).toBe(
      "Maya, with Claude Code, updated the body.",
    );
    expect(sentenceOf({ person: "Maya" }, "updated the body")).toBe("Maya updated the body.");
    expect(sentenceOf({ agent: "Codex" }, "created this concept")).toBe(
      "Codex created this concept.",
    );
    expect(sentenceOf({}, "changed it")).toBe("An agent changed it.");
  });
});

describe("unifiedDiff and changeDetail", () => {
  test("hunks with their line numbers and two lines of context", () => {
    const before = ["a", "b", "c", "d", "e", "f", "g", "h"].join("\n");
    const after = ["a", "b", "c", "D", "e", "f", "g", "h"].join("\n");
    expect(unifiedDiff(lineDiff(before, after)).text).toBe(
      ["@@ -2,5 +2,5 @@", " b", " c", "-d", "+D", " e", " f"].join("\n"),
    );
  });

  test("a long diff is cut, and says so", () => {
    const before = Array.from({ length: 300 }, (_, i) => `line ${i}`).join("\n");
    const c = revisionChanges(snap({ body: before }), snap({ body: "" }));
    const d = changeDetail(c);
    expect(d.diff?.split("\n").length).toBeLessThanOrEqual(80);
    expect(d.diff_truncated).toMatch(/^Showing 79 of 300 diff lines/);
  });

  test("values from and to, long ones cut", () => {
    const d = changeDetail(
      revisionChanges(
        snap(),
        snap({
          fm: { type: "Note", title: "Refunds", tags: ["billing"], description: "x".repeat(900) },
        }),
      ),
    );
    expect(d.values?.description?.from).toBeNull();
    expect(String(d.values?.description?.to)).toHaveLength(501);
  });
});
