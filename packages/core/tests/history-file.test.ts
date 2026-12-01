/**
 * The export's audit trail (`@librocat/core/history-file`): what a good
 * history.jsonl reads as, and every rule a bad one breaks, named by line.
 */

import { describe, expect, test } from "vitest";
import {
  canonicalJson,
  groupHistory,
  HISTORY_FORMAT,
  HistoryError,
  type HistoryRecord,
  historyLine,
  parseHistory,
  personOfText,
  personText,
} from "../src/history-file.ts";

const header = {
  type: "header",
  format: HISTORY_FORMAT,
  version: 1,
  exported_at: 1_764_600_000_000,
  approve_changes: true,
  emails: true,
} as const;

const rev = (concept: string, seq: number, over: Record<string, unknown> = {}) => ({
  type: "revision" as const,
  concept,
  seq,
  kind: seq === 1 ? ("create" as const) : ("update" as const),
  at: 1_764_500_000_000 + seq,
  by: "agent",
  client: "Claude Code",
  person: { name: "Maya", email: "maya@acme.test" },
  cid: concept,
  frontmatter: { type: "Note", title: `v${seq}` },
  body: `Version ${seq}.`,
  ...over,
});

const req = (over: Record<string, unknown> = {}) => ({
  type: "request" as const,
  kind: "edit" as const,
  concept: "ops/deploy",
  status: "open" as const,
  reason: 'Changes the body of "Deploy".',
  change: { body: "New." },
  base: 2,
  by: "agent",
  client: "Codex",
  person: { name: "Raj" },
  at: 1_764_550_000_000,
  ...over,
});

const file = (...records: unknown[]) =>
  `${records.map((r) => historyLine(r as HistoryRecord)).join("\n")}\n`;

const concepts = new Set(["ops/deploy", "ops/rollback"]);
const read = (text: string, limits?: { bytes?: number; lines?: number; line?: number }) =>
  parseHistory(text, { concepts, limits });

describe("parseHistory", () => {
  test("a good file: the header, each concept's revisions in order, the requests", () => {
    const h = read(
      file(
        header,
        rev("ops/deploy", 1),
        rev("ops/rollback", 1),
        rev("ops/deploy", 2),
        req(),
        req({ kind: "add", concept: "ops/new", base: undefined, change: { type: "Note" } }),
        req({
          status: "dismissed",
          concept: "ops/gone",
          decided_at: 1_764_560_000_000,
          decided_by: { name: "Ana" },
          note: "No.",
        }),
      ),
    );
    expect(h.header.approve_changes).toBe(true);
    expect(h.revisions.get("ops/deploy")?.map((r) => r.seq)).toEqual([1, 2]);
    expect(h.revisions.get("ops/rollback")?.map((r) => r.seq)).toEqual([1]);
    expect(h.requests.map((r) => r.status)).toEqual(["open", "open", "dismissed"]);
    const g = groupHistory(h, concepts);
    expect(g.byConcept.get("ops/deploy")?.requests).toHaveLength(1);
    expect(g.others.map((r) => r.concept)).toEqual(["ops/new", "ops/gone"]);
  });

  test("seq may skip (older revisions pruned), and CRLF line ends read", () => {
    const text = file(header, rev("ops/deploy", 4), rev("ops/deploy", 9)).replace(/\n/g, "\r\n");
    expect(
      read(text)
        .revisions.get("ops/deploy")
        ?.map((r) => r.seq),
    ).toEqual([4, 9]);
  });

  const bad: [string, string, RegExp][] = [
    ["empty", "", /is empty/],
    ["not JSON", `${historyLine(header)}\n{nope\n`, /line 2: not valid JSON/],
    ["no header first", file(rev("ops/deploy", 1)), /line 1: the first line must be the header/],
    ["a newer version", file({ ...header, version: 2 }), /newer librocat/],
    ["a second header", file(header, header), /line 2: a second header/],
    ["an unknown record", file(header, { type: "comment" }), /unknown record type/],
    [
      "an unknown field",
      file(header, { ...rev("ops/deploy", 1), extra: 1 }),
      /unknown field "extra"/,
    ],
    [
      "a missing field",
      file(header, { ...rev("ops/deploy", 1), body: undefined }),
      /missing "body"/,
    ],
    ["a bad kind", file(header, rev("ops/deploy", 1, { kind: "merge" })), /"kind" must be one of/],
    [
      "seq not increasing",
      file(header, rev("ops/deploy", 2), rev("ops/deploy", 2)),
      /seq must increase/,
    ],
    ["seq not whole", file(header, rev("ops/deploy", 1.5)), /"seq" must be a whole number/],
    ["a concept not in the zip", file(header, rev("ops/elsewhere", 1)), /isn't in this export/],
    [
      "an id escaping the bundle",
      file(header, rev("ops/deploy", 1, { cid: "../x" })),
      /isn't a concept id/,
    ],
    [
      "a reserved id",
      file(header, rev("ops/deploy", 1, { cid: "ops/index" })),
      /isn't a concept id/,
    ],
    ["a bad time", file(header, rev("ops/deploy", 1, { at: -5 })), /"at" must be a time/],
    [
      "a bad person",
      file(header, rev("ops/deploy", 1, { person: { name: "M", role: "x" } })),
      /unknown field "role"/,
    ],
    [
      "a bad email",
      file(header, rev("ops/deploy", 1, { person: { email: "not an email" } })),
      /isn't an email/,
    ],
    [
      "a frontmatter list",
      file(header, rev("ops/deploy", 1, { frontmatter: [] })),
      /"frontmatter" must be an object/,
    ],
    [
      "an unstorable key",
      file(header, rev("ops/deploy", 1, { frontmatter: { $x: 1 } })),
      /can't store/,
    ],
    [
      "an open edit on a missing concept",
      file(header, req({ concept: "ops/elsewhere" })),
      /isn't in this export/,
    ],
    [
      "an open add over a missing concept",
      file(header, req({ kind: "add", concept: "ops/elsewhere", base: 1 })),
      /isn't in this export/,
    ],
    [
      "an open request with a decision",
      file(header, req({ note: "No." })),
      /an open request has no decision/,
    ],
    ["a bad status", file(header, req({ status: "verified" })), /"status" must be one of/],
    [
      "a bad change field",
      file(header, req({ change: { body: "b", draft: "x" } })),
      /unknown field "draft"/,
    ],
    ["bad tags", file(header, req({ change: { tags: [1] } })), /must be a list of text/],
  ];
  for (const [what, text, error] of bad) {
    test(`refused: ${what}`, () => {
      expect(() => read(text)).toThrow(HistoryError);
      expect(() => read(text)).toThrow(error);
    });
  }

  test("refused: over its bytes, its lines, or a line's size", () => {
    const text = file(header, rev("ops/deploy", 1), rev("ops/deploy", 2));
    expect(() => read(text, { bytes: 100 })).toThrow(/is over 100 bytes/);
    expect(() => read(text, { lines: 2 })).toThrow(/over 2 lines/);
    expect(() =>
      read(file(header, rev("ops/deploy", 1, { body: "x".repeat(4_000) })), { line: 2_048 }),
    ).toThrow(/line 2: over 2 KB/);
  });
});

describe("people as text", () => {
  test("a name and an email, either, and back", () => {
    expect(personText({ name: "Maya", email: "maya@acme.test" })).toBe("Maya <maya@acme.test>");
    expect(personText({ name: "Maya" })).toBe("Maya");
    expect(personText({ email: "maya@acme.test" })).toBe("maya@acme.test");
    expect(personText(undefined)).toBeUndefined();
    expect(personOfText("Maya <maya@acme.test>")).toEqual({
      name: "Maya",
      email: "maya@acme.test",
    });
    expect(personOfText("maya@acme.test")).toEqual({ email: "maya@acme.test" });
    expect(personOfText("Maya Ríos")).toEqual({ name: "Maya Ríos" });
  });
});

test("canonicalJson ignores key order", () => {
  expect(canonicalJson({ b: 1, a: [{ d: 2, c: 3 }] })).toBe(
    canonicalJson({ a: [{ c: 3, d: 2 }], b: 1 }),
  );
  expect(canonicalJson({ a: 1 })).not.toBe(canonicalJson({ a: 2 }));
});
