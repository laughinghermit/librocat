/**
 * Portable history (convex/portable.ts, @librocat/core/history-file): a
 * library's revisions and change requests go out in the export's
 * history.jsonl and come back through Import's reader (convex/importZip.ts
 * readBundle) as the rows Import writes: the same versions and diffs, the
 * same people as text unless a member here has their email, the imported
 * marks' inputs, and an open request that still applies.
 */

import { readFileSync } from "node:fs";
import { dump } from "@librocat/core/format";
import { revisionChanges, type Snapshot } from "@librocat/core/history";
import {
  HISTORY_FILE,
  HISTORY_FORMAT,
  HistoryError,
  historyLine,
} from "@librocat/core/history-file";
import JSZip from "jszip";
import { describe, expect, test } from "vitest";
import type { Doc } from "../convex/_generated/dataModel";
import { conflictOf } from "../convex/changes";
import { readBundle } from "../convex/importZip";
import { MAX_BODY_BYTES } from "../convex/model";
import {
  identify,
  recordedPerson,
  requestRecord,
  restoreRequest,
  restoreRevision,
  revisionRecord,
  revisionsToKeep,
  sendable,
  storableVersion,
} from "../convex/portable";

// ---- the library it comes from ------------------------------------------------------

const people: Record<string, { name: string; email: string }> = {
  "u-maya": { name: "Maya", email: "maya@acme.test" },
  "u-raj": { name: "Raj", email: "raj@acme.test" },
  "u-ana": { name: "Ana", email: "ana@acme.test" },
};

/** The source library's person lookup, as historyPageOf makes it. */
const lookup = (emails: boolean) => async (userId?: string, text?: string) =>
  recordedPerson(userId ? people[userId] : text ? { name: text } : undefined, emails);

const T0 = 1_760_000_000_000;
let n = 0;
function revision(over: Partial<Doc<"revisions">> & { seq: number }): Doc<"revisions"> {
  n += 1;
  return {
    _id: `rev${n}` as Doc<"revisions">["_id"],
    _creationTime: T0 + n * 60_000,
    workspaceId: "ws1" as Doc<"revisions">["workspaceId"],
    conceptId: "c1" as Doc<"revisions">["conceptId"],
    cid: "ops/deploy",
    kind: "update",
    by: "agent",
    frontmatter: { type: "Note", title: "Deploy" },
    body: "",
    ...over,
  };
}
function proposal(over: Partial<Doc<"proposals">>): Doc<"proposals"> {
  n += 1;
  return {
    _id: `p${n}` as Doc<"proposals">["_id"],
    _creationTime: T0 + n * 60_000,
    workspaceId: "ws1" as Doc<"proposals">["workspaceId"],
    kind: "edit",
    subject: "ops/deploy",
    reason: 'Changes the body of "Deploy".',
    by: "agent",
    status: "open",
    ...over,
  };
}

const deploy = [
  revision({
    seq: 1,
    kind: "create",
    userId: "u-maya",
    client: "Claude Code",
    body: "Deploys run at 10:00.\nAsk ops first.",
  }),
  revision({
    seq: 2,
    userId: "u-raj",
    client: "Codex",
    frontmatter: { type: "Note", title: "Deploy", tags: ["ops"] },
    body: "Deploys run at 10:00.\nAsk ops first.",
  }),
  revision({
    seq: 3,
    userId: "u-raj",
    client: "Codex",
    approvedBy: "u-ana",
    frontmatter: { type: "Note", title: "Deploys", tags: ["ops"], verified: "2026-11-01" },
    body: "Deploys run at 9:00.\nAsk ops first.\nNever on Fridays.",
  }),
];
const rollback = [
  revision({
    seq: 1,
    kind: "create",
    cid: "ops/undo",
    by: "human",
    userId: "u-ana",
    frontmatter: { type: "Decision", title: "Undo" },
    body: "Roll back with the last tag.",
  }),
  revision({
    seq: 2,
    kind: "rename",
    cid: "ops/rollback",
    by: "human",
    userId: "u-ana",
    frontmatter: { type: "Decision", title: "Undo" },
    body: "Roll back with the last tag.",
  }),
];
const requests = [
  proposal({
    status: "approved",
    change: { body: deploy[2]?.body },
    base: 2,
    userId: "u-raj",
    client: "Codex",
    decidedAt: T0 + 10_000_000,
    decidedBy: "u-ana",
  }),
  proposal({
    status: "dismissed",
    change: { body: "Deploys run at midnight." },
    base: 3,
    userId: "u-maya",
    client: "Claude Code",
    decidedAt: T0 + 11_000_000,
    decidedBy: "u-ana",
    note: "Midnight is when backups run.",
  }),
  proposal({
    status: "open",
    change: { body: "Deploys run at 9:30.\nAsk ops first.\nNever on Fridays." },
    base: 3,
    userId: "u-maya",
    client: "Claude Code",
  }),
];

/** The library part's zip as Export writes it: the Markdown, and history.jsonl at the root. */
async function exportZip(emails: boolean) {
  const person = lookup(emails);
  const lines = [
    historyLine({
      type: "header",
      format: HISTORY_FORMAT,
      version: 1,
      exported_at: T0 + 20_000_000,
      approve_changes: true,
      emails,
    }),
  ];
  for (const r of deploy) lines.push(historyLine(await revisionRecord(r, "ops/deploy", person)));
  for (const r of rollback)
    lines.push(historyLine(await revisionRecord(r, "ops/rollback", person)));
  for (const p of requests) {
    const rec = await requestRecord(p, person);
    if (rec) lines.push(historyLine(rec));
  }
  const zip = new JSZip();
  for (const [id, revs] of [
    ["ops/deploy", deploy],
    ["ops/rollback", rollback],
  ] as const) {
    const last = revs.at(-1) as Doc<"revisions">;
    const fm = last.frontmatter as Record<string, unknown>;
    zip.file(
      `okf/${id}.md`,
      dump({ id, type: String(fm.type), frontmatter: fm, body: last.body, links: [] }),
    );
  }
  zip.file(HISTORY_FILE, `${lines.join("\n")}\n`);
  return { bytes: await zip.generateAsync({ type: "uint8array" }), lines };
}

const snapshot = (r: {
  cid: string;
  kind: Snapshot["kind"];
  frontmatter: unknown;
  body: string;
}) => ({
  cid: r.cid,
  kind: r.kind,
  frontmatter: r.frontmatter as Record<string, unknown>,
  body: r.body,
});

/** What History shows for each revision: its diff from the one before. */
const diffs = (
  revs: { cid: string; kind: Snapshot["kind"]; frontmatter: unknown; body: string }[],
) => revs.map((r, i) => revisionChanges(i ? snapshot(revs[i - 1] as typeof r) : null, snapshot(r)));

// ---- the round trip ---------------------------------------------------------------------

describe("export, then import into a fresh library", () => {
  // Maya is a member of the library it's imported into, with another user id; Raj and Ana aren't.
  const members = { "maya@acme.test": "u-maya-here" };

  test("the same versions in seq order, and the same diffs", async () => {
    const b = await readBundle((await exportZip(true)).bytes);
    expect(b.concepts.map((c) => c.id).sort()).toEqual(["ops/deploy", "ops/rollback"]);
    const h = b.history?.byConcept.get("ops/deploy");
    expect(h?.current).toBe(true);
    const restored = sendable((h?.revisions ?? []).map((r) => restoreRevision(r, members)));
    expect(restored.map((r) => r.seq)).toEqual([1, 2, 3]);
    expect(diffs(restored)).toEqual(diffs(deploy));
    // A rename reads as one after the trip too.
    const rb = b.history?.byConcept.get("ops/rollback");
    expect(rb?.current).toBe(true);
    const back = (rb?.revisions ?? []).map((r) => restoreRevision(r, members));
    expect(diffs(back)).toEqual(diffs(rollback));
    expect(diffs(back)[1]?.fields).toEqual([{ field: "id", from: "ops/undo", to: "ops/rollback" }]);
  });

  test("who wrote and approved each: a member by email, else their recorded text; when, as recorded", async () => {
    const b = await readBundle((await exportZip(true)).bytes);
    const revs = (b.history?.byConcept.get("ops/deploy")?.revisions ?? []).map((r) =>
      restoreRevision(r, members),
    );
    expect(revs.map((r) => ({ userId: r.userId, person: r.person, client: r.client }))).toEqual([
      { userId: "u-maya-here", person: undefined, client: "Claude Code" },
      { userId: undefined, person: "Raj <raj@acme.test>", client: "Codex" },
      { userId: undefined, person: "Raj <raj@acme.test>", client: "Codex" },
    ]);
    expect(revs[2]?.approver).toBe("Ana <ana@acme.test>");
    expect(revs[2]?.approvedBy).toBeUndefined();
    expect(revs.map((r) => r.at)).toEqual(deploy.map((r) => r._creationTime));
  });

  test("the decided requests come back decided; the open one still open, and it applies", async () => {
    const b = await readBundle((await exportZip(true)).bytes);
    const reqs = (b.history?.byConcept.get("ops/deploy")?.requests ?? []).map((r) =>
      restoreRequest(r, members),
    );
    expect(reqs.map((r) => r.status)).toEqual(["approved", "dismissed", "open"]);
    expect(reqs[0]).toMatchObject({
      decider: "Ana <ana@acme.test>",
      person: "Raj <raj@acme.test>",
    });
    expect(reqs[1]).toMatchObject({
      note: "Midnight is when backups run.",
      userId: "u-maya-here",
      decidedAt: T0 + 11_000_000,
    });
    const open = reqs[2];
    expect(open).toMatchObject({
      status: "open",
      base: 3,
      userId: "u-maya-here",
      client: "Claude Code",
    });
    expect(open?.decidedAt).toBeUndefined();
    expect(open?.at).toBe(requests[2]?._creationTime);
    // The newest restored revision is the one it was filed against: an Admin here can approve it.
    const latest = b.history?.byConcept.get("ops/deploy")?.revisions.at(-1)?.seq ?? null;
    expect(conflictOf({ kind: "edit", base: open?.base }, latest)).toBeNull();
  });

  test("the Approve changes setting travels in the header", async () => {
    const b = await readBundle((await exportZip(true)).bytes);
    expect(b.history?.header.approve_changes).toBe(true);
  });

  test("exported by someone who isn't an Admin: names only, never an email", async () => {
    const { lines } = await exportZip(false);
    expect(lines.slice(1).join("\n")).not.toMatch(/@acme\.test/);
    const b = await readBundle((await exportZip(false)).bytes);
    const revs = (b.history?.byConcept.get("ops/deploy")?.revisions ?? []).map((r) =>
      restoreRevision(r, members),
    );
    // No email, so nobody is matched: the names stay text.
    expect(revs.map((r) => r.person)).toEqual(["Maya", "Raj", "Raj"]);
    expect(revs.every((r) => r.userId === undefined)).toBe(true);
  });

  test("a concept whose Markdown was edited by hand isn't current: the import's write follows", async () => {
    const { lines } = await exportZip(true);
    const zip = new JSZip();
    zip.file("okf/ops/deploy.md", "---\ntype: Note\ntitle: Deploys\n---\nEdited by hand.\n");
    zip.file(
      "okf/ops/rollback.md",
      "---\ntype: Decision\ntitle: Undo\n---\nRoll back with the last tag.",
    );
    zip.file(HISTORY_FILE, `${lines.join("\n")}\n`);
    const b = await readBundle(await zip.generateAsync({ type: "uint8array" }));
    expect(b.history?.byConcept.get("ops/deploy")?.current).toBe(false);
    expect(b.history?.byConcept.get("ops/rollback")?.current).toBe(true);
  });
});

describe("what Import refuses or leaves out", () => {
  const zipWith = async (history: string) => {
    const zip = new JSZip();
    zip.file("okf/ops/deploy.md", "---\ntype: Note\ntitle: Deploy\n---\nBody.\n");
    zip.file(HISTORY_FILE, history);
    return await zip.generateAsync({ type: "uint8array" });
  };
  const head = historyLine({
    type: "header",
    format: HISTORY_FORMAT,
    version: 1,
    exported_at: T0,
    approve_changes: false,
    emails: false,
  });

  test("a malformed history fails the whole piece, naming the line", async () => {
    await expect(readBundle(await zipWith(`${head}\n{"type":"revision"}\n`))).rejects.toThrow(
      HistoryError,
    );
    await expect(readBundle(await zipWith(`${head}\nnot json\n`))).rejects.toThrow(
      /line 2: not valid JSON/,
    );
    const elsewhere = historyLine({
      type: "revision",
      concept: "ops/elsewhere",
      seq: 1,
      kind: "create",
      at: T0,
      by: "agent",
      cid: "ops/elsewhere",
      frontmatter: { type: "Note" },
      body: "",
    });
    await expect(readBundle(await zipWith(`${head}\n${elsewhere}\n`))).rejects.toThrow(
      /isn't in this export/,
    );
  });

  test("an oversized line is refused", async () => {
    const huge = historyLine({
      type: "revision",
      concept: "ops/deploy",
      seq: 1,
      kind: "create",
      at: T0,
      by: "agent",
      cid: "ops/deploy",
      frontmatter: { type: "Note" },
      body: "x".repeat(600 * 1024),
    });
    await expect(readBundle(await zipWith(`${head}\n${huge}\n`))).rejects.toThrow(/over 512 KB/);
  });

  test("an old zip, without history.jsonl, imports as before", async () => {
    const b = await readBundle(
      readFileSync(new URL("../browser/fixtures/import.zip", import.meta.url)),
    );
    expect(b.history).toBeUndefined();
    expect(b.concepts).toHaveLength(2);
  });

  test("a past version over the size limits or holding a secret stays out", () => {
    const ok = { frontmatter: { type: "Note" }, body: "fine" };
    expect(storableVersion(ok)).toBe(true);
    expect(storableVersion({ ...ok, body: "x".repeat(MAX_BODY_BYTES + 1) })).toBe(false);
    expect(storableVersion({ ...ok, body: `key: ${"sk_live_"}${"a".repeat(24)}` })).toBe(false);
    expect(storableVersion({ frontmatter: { description: "d".repeat(20_000) }, body: "" })).toBe(
      false,
    );
  });

  test("the newest versions within the library's room, at least the newest one", () => {
    const revs = Array.from({ length: 150 }, (_, i) => i + 1);
    expect(revisionsToKeep(revs, 0, 2_000)).toEqual(revs.slice(-100));
    expect(revisionsToKeep(revs, 1_990, 2_000)).toEqual(revs.slice(-10));
    expect(revisionsToKeep(revs, 2_000, 2_000)).toEqual([150]);
  });

  test("a person with no email, or an email no member has, stays text", () => {
    const members = { "maya@acme.test": "u1" };
    expect(identify({ name: "Maya", email: "MAYA@acme.test" }, members)).toEqual({ userId: "u1" });
    expect(identify({ name: "Raj", email: "raj@acme.test" }, members)).toEqual({
      text: "Raj <raj@acme.test>",
    });
    expect(identify({ name: "Raj" }, members)).toEqual({ text: "Raj" });
    expect(identify(undefined, members)).toEqual({});
  });
});
