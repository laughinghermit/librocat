/**
 * Portable history: the export's `history.jsonl` (@librocat/core/history-file)
 * and what Import restores from it.
 *
 * - Export (`historyPage`, walked by src/app/dashboard/export/route.ts): every
 *   concept's revisions, then the change requests (add, edit, delete; open
 *   and decided), a page a call. People are written as text: their name, and
 *   their email only when an Admin exports (as convex/home.ts teamForAgent
 *   shows emails to Admins only).
 * - Import (convex/imports.ts, from convex/importZip.ts): for a concept the
 *   import creates, its recorded revisions in place of the import's own,
 *   with their seq, so History and its diffs read as they did, and the
 *   requests about it, open ones still open. Each restored row is marked
 *   imported (when, by whom); a recorded person becomes a member only when
 *   a member of this library has their email, else stays text. Nothing here
 *   creates an account or grants access. A concept already in the library
 *   keeps its own history: the import adds one revision, as it always has.
 */

import { assertNoSecrets, STANDARD_KEYS } from "@librocat/core/format";
import {
  canonicalJson,
  HISTORY_FORMAT,
  HISTORY_VERSION,
  type HistoryPerson,
  type HistoryRequest,
  type HistoryRevision,
  historyLine,
  personOfText,
  personText,
} from "@librocat/core/history-file";
import { THESAURUS_ID } from "@librocat/core/library";
import { type Infer, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { type MutationCtx, mutation, type QueryCtx } from "./_generated/server";
import { surfaced } from "./errors";
import { authUserId } from "./identity";
import { roleIn } from "./membership";
import { metered } from "./metered";
import * as model from "./model";
import { sizeOf } from "./size";
import { requireWorkspace } from "./workspaces";

// ---- export ---------------------------------------------------------------------

/** Revisions or requests a page: a revision is at most a concept whole (about 80 KB self-hosted). */
const PAGE = 100;

type Cursor = { s: "rev" | "req"; k: number; c: string | null };

function readCursor(cursor: string | null): Cursor {
  if (cursor === null) return { s: "rev", k: 0, c: null };
  try {
    const x = JSON.parse(cursor) as Cursor;
    if (
      (x.s === "rev" || x.s === "req") &&
      Number.isInteger(x.k) &&
      x.k >= 0 &&
      x.k < model.CHANGE_KINDS.length &&
      (x.c === null || typeof x.c === "string")
    ) {
      return x;
    }
  } catch {
    // Falls through.
  }
  throw new Error("not a history cursor");
}

type User = { name?: string | null; email?: string | null };

/** People as the file writes them, each looked up once a page. */
function peopleOf(ctx: QueryCtx, emails: boolean) {
  const users = new Map<string, User | null>();
  return async (userId: string | undefined, text: string | undefined) => {
    let p: HistoryPerson | undefined;
    if (userId) {
      if (!users.has(userId)) users.set(userId, (await model.userById(ctx, userId)) as User | null);
      const u = users.get(userId);
      if (u) p = { name: u.name?.trim() || undefined, email: u.email ?? undefined };
    }
    return recordedPerson(p ?? personOfText(text), emails);
  };
}

/** A person as the file records them: no email unless `emails`; never an email in place of a name. Pure. */
export function recordedPerson(
  p: HistoryPerson | undefined,
  emails: boolean,
): HistoryPerson | undefined {
  if (!p) return undefined;
  const name = p.name?.slice(0, 200) || undefined;
  const email =
    emails && p.email && p.email.length <= 320 && /^[^\s@<>]+@[^\s@<>]+$/.test(p.email)
      ? p.email
      : undefined;
  if (!name && !email) return undefined;
  return { ...(name ? { name } : {}), ...(email ? { email } : {}) };
}

type Person = (
  userId: string | undefined,
  text: string | undefined,
) => Promise<HistoryPerson | undefined>;

/** A revision row as its record. */
export async function revisionRecord(
  r: Doc<"revisions">,
  concept: string,
  person: Person,
): Promise<HistoryRevision> {
  const who = await person(r.userId, r.person);
  const approver = await person(r.approvedBy, r.approver);
  const fm = r.frontmatter;
  return {
    type: "revision",
    concept,
    seq: r.seq,
    kind: r.kind,
    at: r.recordedAt ?? r._creationTime,
    by: r.by || "agent",
    ...(r.client ? { client: r.client.slice(0, 200) } : {}),
    ...(who ? { person: who } : {}),
    ...(approver ? { approved_by: approver } : {}),
    cid: r.cid,
    frontmatter: fm && typeof fm === "object" && !Array.isArray(fm) ? fm : {},
    body: r.body,
  };
}

/** A change request's row as its record; null for anything else on the shelf. */
export async function requestRecord(
  p: Doc<"proposals">,
  person: Person,
): Promise<HistoryRequest | null> {
  if (!model.isChangeKind(p.kind)) return null;
  if (p.status !== "open" && p.status !== "approved" && p.status !== "dismissed") return null;
  const who = await person(p.userId, p.person);
  const decided = p.status !== "open";
  const decider = decided ? await person(p.decidedBy, p.decider) : undefined;
  return {
    type: "request",
    kind: p.kind,
    concept: p.subject,
    status: p.status,
    reason: p.reason.slice(0, 2_000),
    ...(p.change ? { change: p.change } : {}),
    ...(p.base !== undefined ? { base: p.base } : {}),
    by: p.by || "agent",
    ...(p.client ? { client: p.client.slice(0, 200) } : {}),
    ...(who ? { person: who } : {}),
    at: p.recordedAt ?? p._creationTime,
    ...(decided && p.decidedAt ? { decided_at: p.decidedAt } : {}),
    ...(decider ? { decided_by: decider } : {}),
    ...(decided && p.note ? { note: p.note } : {}),
  };
}

/**
 * One page of `history.jsonl`, as its lines: the header first, then the
 * revisions (the library's, oldest first), then the change requests, kind
 * by kind. The thesaurus's history stays out: Import sets its terms.
 */
export async function historyPageOf(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  cursor: string | null,
  emails: boolean,
) {
  const at = readCursor(cursor);
  const lines: string[] = [];
  if (cursor === null) {
    lines.push(
      historyLine({
        type: "header",
        format: HISTORY_FORMAT,
        version: HISTORY_VERSION,
        exported_at: Date.now(),
        approve_changes: ws.approvals === true,
        emails,
      }),
    );
  }
  const person = peopleOf(ctx, emails);
  let next: Cursor | null;
  if (at.s === "rev") {
    const page = await ctx.db
      .query("revisions")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
      .paginate({ cursor: at.c, numItems: PAGE });
    const concepts = new Map<Id<"concepts">, Doc<"concepts"> | null>();
    for (const r of page.page) {
      if (!concepts.has(r.conceptId)) concepts.set(r.conceptId, await ctx.db.get(r.conceptId));
      const row = concepts.get(r.conceptId);
      if (!row || row.cid === THESAURUS_ID) continue;
      lines.push(historyLine(await revisionRecord(r, row.cid, person)));
    }
    next = page.isDone ? { s: "req", k: 0, c: null } : { s: "rev", k: 0, c: page.continueCursor };
  } else {
    const kind = model.CHANGE_KINDS[at.k] as model.ChangeKind;
    const page = await ctx.db
      .query("proposals")
      .withIndex("by_workspace_key", (q) => q.eq("workspaceId", ws._id).eq("kind", kind))
      .paginate({ cursor: at.c, numItems: PAGE });
    for (const p of page.page) {
      if (p.subject === THESAURUS_ID) continue;
      const rec = await requestRecord(p, person);
      if (rec) lines.push(historyLine(rec));
    }
    next = !page.isDone
      ? { s: "req", k: at.k, c: page.continueCursor }
      : at.k + 1 < model.CHANGE_KINDS.length
        ? { s: "req", k: at.k + 1, c: null }
        : null;
  }
  return { lines, cursor: next ? JSON.stringify(next) : null };
}

/**
 * A page of the export's history (src/app/dashboard/export/route.ts), counted
 * by what it reads as the export's other pages are. Emails only for an Admin.
 */
export const historyPage = mutation({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { cursor }) => {
    const ws = await requireWorkspace(ctx);
    const me = await authUserId(ctx);
    const emails = !!me && (await roleIn(ctx, ws, me)) === "admin";
    return await metered(ctx, ws, (c) => surfaced(() => historyPageOf(c, ws, cursor, emails)));
  },
});

// ---- import -----------------------------------------------------------------------

/** A recorded revision, as Import writes it: its person a member, or their text. */
export const restoredRevision = v.object({
  seq: v.number(),
  kind: v.union(v.literal("create"), v.literal("update"), v.literal("rename"), v.literal("index")),
  at: v.number(),
  by: v.string(),
  client: v.optional(v.string()),
  userId: v.optional(v.string()),
  person: v.optional(v.string()),
  approvedBy: v.optional(v.string()),
  approver: v.optional(v.string()),
  cid: v.string(),
  frontmatter: v.any(),
  body: v.string(),
});
export type RestoredRevision = Infer<typeof restoredRevision>;

/** A recorded change request, as Import writes it. */
export const restoredRequest = v.object({
  kind: v.union(v.literal("add"), v.literal("edit"), v.literal("delete")),
  subject: v.string(),
  status: v.union(v.literal("open"), v.literal("approved"), v.literal("dismissed")),
  reason: v.string(),
  // Checked against the file's rules (@librocat/core/history-file parseHistory).
  change: v.optional(v.any()),
  base: v.optional(v.number()),
  by: v.string(),
  client: v.optional(v.string()),
  userId: v.optional(v.string()),
  person: v.optional(v.string()),
  at: v.number(),
  decidedAt: v.optional(v.number()),
  decidedBy: v.optional(v.string()),
  decider: v.optional(v.string()),
  note: v.optional(v.string()),
});
export type RestoredRequest = Infer<typeof restoredRequest>;

/** A concept's history as Import sends it; `current`: its newest revision is the Markdown file. */
export const restoredHistory = v.object({
  current: v.boolean(),
  revisions: v.array(restoredRevision),
  requests: v.array(restoredRequest),
});
export type RestoredHistory = Infer<typeof restoredHistory>;

/**
 * Who a recorded person is here: the member with their email (`members`,
 * lowercased email to user id), else their text. Pure.
 */
export function identify(
  p: HistoryPerson | undefined,
  members: Record<string, string>,
): { userId?: string; text?: string } {
  if (!p) return {};
  const userId = p.email ? members[p.email.trim().toLowerCase()] : undefined;
  return userId ? { userId } : { text: personText(p) };
}

/** A revision's record as Import sends it. Pure. */
export function restoreRevision(
  r: HistoryRevision,
  members: Record<string, string>,
): RestoredRevision {
  const who = identify(r.person, members);
  const approver = identify(r.approved_by, members);
  return {
    seq: r.seq,
    kind: r.kind,
    at: r.at,
    by: r.by,
    ...(r.client ? { client: r.client } : {}),
    ...(who.userId ? { userId: who.userId } : who.text ? { person: who.text } : {}),
    ...(approver.userId
      ? { approvedBy: approver.userId }
      : approver.text
        ? { approver: approver.text }
        : {}),
    cid: r.cid,
    frontmatter: r.frontmatter,
    body: r.body,
  };
}

/** A request's record as Import sends it. Pure. */
export function restoreRequest(
  r: HistoryRequest,
  members: Record<string, string>,
): RestoredRequest {
  const who = identify(r.person, members);
  const decider = identify(r.decided_by, members);
  return {
    kind: r.kind,
    subject: r.concept,
    status: r.status,
    reason: r.reason,
    ...(r.change ? { change: r.change } : {}),
    ...(r.base !== undefined ? { base: r.base } : {}),
    by: r.by,
    ...(r.client ? { client: r.client } : {}),
    ...(who.userId ? { userId: who.userId } : who.text ? { person: who.text } : {}),
    at: r.at,
    ...(r.decided_at !== undefined ? { decidedAt: r.decided_at } : {}),
    ...(decider.userId
      ? { decidedBy: decider.userId }
      : decider.text
        ? { decider: decider.text }
        : {}),
    ...(r.note ? { note: r.note } : {}),
  };
}

/** The emails a history names, lowercased, to look up among the library's members. Pure. */
export function emailsIn(people: (HistoryPerson | undefined)[]): string[] {
  const out = new Set<string>();
  for (const p of people) if (p?.email) out.add(p.email.trim().toLowerCase());
  return [...out];
}

/** Whether a past version passes the checks a write does (no secrets, within the sizes). Pure. */
export function storableVersion(r: Pick<RestoredRevision, "frontmatter" | "body">): boolean {
  const fm = (r.frontmatter ?? {}) as Record<string, unknown>;
  const text = (x: unknown) => (typeof x === "string" ? x : undefined);
  try {
    assertNoSecrets(text(fm.title), text(fm.description), r.body);
  } catch {
    return false;
  }
  return (
    new TextEncoder().encode(r.body).length <= model.MAX_BODY_BYTES &&
    sizeOf(fm) <= model.MAX_RECORD_BYTES
  );
}

/** The most of a concept's history one write carries: well within a Convex call's arguments. */
export const HISTORY_WRITE_BYTES = 8 * 1024 * 1024;

/**
 * The recorded versions of a concept Import sends with it: those that pass
 * a write's checks, the newest REVISIONS_PER_CONCEPT, within
 * HISTORY_WRITE_BYTES. Pure.
 */
export function sendable(revs: RestoredRevision[]): RestoredRevision[] {
  const ok = revs.filter(storableVersion).slice(-model.REVISIONS_PER_CONCEPT);
  let bytes = 0;
  let from = ok.length;
  while (from > 0) {
    const r = ok[from - 1] as RestoredRevision;
    bytes += sizeOf(r.frontmatter) + new TextEncoder().encode(r.body).length + 256;
    if (bytes > HISTORY_WRITE_BYTES) break;
    from -= 1;
  }
  return ok.slice(from);
}

/** The revisions a library keeps of a concept's recorded ones: the newest, within its room. Pure. */
export function revisionsToKeep<T>(revs: T[], counted: number, kept: number): T[] {
  if (model.SELF_HOST) return revs;
  const room = Math.min(model.REVISIONS_PER_CONCEPT, Math.max(1, kept - counted));
  return revs.slice(-room);
}

/** The standard frontmatter keys' values, to compare a write with a snapshot. Pure. */
const standardOf = (fm: unknown) =>
  canonicalJson(
    Object.fromEntries(
      Object.entries((fm ?? {}) as Record<string, unknown>).filter(([k]) => STANDARD_KEYS.has(k)),
    ),
  );

const importer = (userId: string): model.Writer => ({ by: "human", userId });

/**
 * Restore a concept's recorded history, right after the import created it
 * (`row`, with the import's own first revision). That revision gives way
 * to the recorded ones, newest within the library's room
 * (REVISIONS_PER_CONCEPT, REVISIONS_KEPT); a past version that fails a
 * write's checks stays out. When the newest is the Markdown the import
 * wrote (`current`), it is the concept as it stands, its whole record
 * back; else the import's write follows as one more revision. Then the
 * requests about it. Returns what it wrote, and how many versions stayed out.
 */
export async function restoreConceptHistory(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  row: Doc<"concepts">,
  history: RestoredHistory,
  userId: string,
  now = Date.now(),
) {
  const marks = { importedAt: now, importedBy: userId };
  let revisions = 0;
  if (history.revisions.length > 0) {
    const made = await ctx.db
      .query("revisions")
      .withIndex("by_concept", (q) => q.eq("conceptId", row._id))
      .collect();
    for (const r of made) await ctx.db.delete(r._id);
    const fresh = (await ctx.db.get(ws._id)) ?? ws;
    let count = Math.max(0, (fresh.revisionCount ?? 0) - made.length);
    const ok = history.revisions.filter(storableVersion);
    const keep = revisionsToKeep(ok, count, model.revisionsKept(fresh.plan));

    const authors = new Set<string>();
    for (const r of keep) {
      await ctx.db.insert("revisions", {
        workspaceId: ws._id,
        conceptId: row._id,
        cid: r.cid,
        seq: r.seq,
        kind: r.kind,
        by: r.by,
        ...(r.client ? { client: r.client } : {}),
        ...(r.userId ? { userId: r.userId } : {}),
        ...(r.approvedBy ? { approvedBy: r.approvedBy } : {}),
        recordedAt: r.at,
        ...(r.person ? { person: r.person } : {}),
        ...(r.approver ? { approver: r.approver } : {}),
        ...marks,
        frontmatter: r.frontmatter,
        body: r.body,
      });
      for (const k of model.authorKeys({ by: r.by, userId: r.userId, client: r.client })) {
        authors.add(k);
      }
    }
    revisions = keep.length;
    count += keep.length;
    await ctx.db.patch(ws._id, { revisionCount: count });
    const last = keep.at(-1);
    const current =
      history.current &&
      last !== undefined &&
      last.seq === history.revisions.at(-1)?.seq &&
      last.cid === row.cid &&
      standardOf(last.frontmatter) === standardOf(row.frontmatter);
    await ctx.db.patch(row._id, {
      authors: [...authors],
      // Its whole record, as the snapshot holds it (what Markdown's import leaves out: a
      // replacement, a check, what Libro cataloged).
      ...(current ? { frontmatter: last.frontmatter } : {}),
    });
    if (!current) await model.recordRevision(ctx, row._id, "update", importer(userId));
    await model.reindexConcept(ctx, ws._id, row, await ctx.db.get(row._id));
  }
  for (const r of history.requests) await insertRequest(ctx, ws._id, r, marks);
  return { revisions, requests: history.requests.length, restored: true };
}

/** A recorded change request, as it stood: an open one waits for an Admin here. */
export async function insertRequest(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  r: RestoredRequest,
  marks: { importedAt: number; importedBy: string },
) {
  await ctx.db.insert("proposals", {
    workspaceId,
    kind: r.kind,
    subject: r.subject,
    reason: r.reason,
    ...(r.change ? { change: r.change as Doc<"proposals">["change"] } : {}),
    ...(r.base !== undefined ? { base: r.base } : {}),
    by: r.by,
    ...(r.userId ? { userId: r.userId } : {}),
    ...(r.client ? { client: r.client } : {}),
    status: r.status,
    ...(r.status !== "open" && r.decidedAt !== undefined ? { decidedAt: r.decidedAt } : {}),
    ...(r.status !== "open" && r.decidedBy ? { decidedBy: r.decidedBy } : {}),
    ...(r.status !== "open" && r.note ? { note: r.note } : {}),
    recordedAt: r.at,
    ...(r.person ? { person: r.person } : {}),
    ...(r.status !== "open" && r.decider ? { decider: r.decider } : {}),
    ...marks,
  });
}

/** The newest revision's snapshot equals the concept parsed from its Markdown. Pure. */
export function isCurrent(
  last: Pick<HistoryRevision, "cid" | "frontmatter" | "body"> | undefined,
  concept: { id: string; frontmatter: Record<string, unknown>; body: string } | undefined,
): boolean {
  return (
    !!last &&
    !!concept &&
    last.cid === concept.id &&
    last.body === concept.body &&
    canonicalJson(last.frontmatter) === canonicalJson(concept.frontmatter)
  );
}
