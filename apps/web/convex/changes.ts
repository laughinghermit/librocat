/**
 * Change requests: "Approve changes", a library's switch (Settings ›
 * General, its Admins only). While it's on, every agent write that changes
 * a concept (`ingest`, `update`, `delete` through the MCP, convex/mcp.ts)
 * waits here as a change request, on Libro's shelf, until someone who may
 * approve it does, on the dashboard. Off by default, on every plan. Like a
 * pull request, but simpler:
 *
 * - One request, several changes. An agent groups related writes with
 *   `request: {title, message}` (its own words for the reviewer), then
 *   `request_id` on the next writes; each change is a `proposals` row whose
 *   `batch` is the `changeRequests` row. Without either, a write is a
 *   request of its own, its line written for it (`reasonOf`). At most
 *   BATCH_MAX changes a request.
 * - Filing (`requestChange`) runs the same checks a write does (model.ts
 *   checkWrite), so the agent hears of a mistake when it proposes. One open
 *   request per person, agent, and concept: a second write by the same
 *   agent for the same person replaces the first, and sends it back for
 *   review.
 * - Who approves (`mayApprove`): the library's Admins; its Editors too when
 *   "Editors can approve too" is on. Nobody approves their own request
 *   when someone else could: an Editor never, an Admin only as the
 *   library's only Admin. Agents never approve.
 * - Deciding (`decideChanges`): approve (each change made then, as its
 *   proposer, with the approver and the request on the revision), reject
 *   (with an optional reason), or send back (a note; the request stays
 *   open, `changes_requested`, until its agent writes again with
 *   `request_id`). Its agent may withdraw it. The requester is emailed each
 *   decision.
 * - Out of date: if the concept changed after the request was filed
 *   (`base`), or is gone, or an add's id was taken meanwhile, approving
 *   marks the request `out_of_date` instead of applying it (a request of
 *   several applies none of them). It goes back to its agent to redo, and
 *   a reviewer may reject it. No three-way merge.
 * - Revert (`revertIn`): an approved change undone as a new revision,
 *   through the same rules (a request when the reverter can't approve).
 *
 * Not held: kept sources (`add_source`, deleting one), `files_changed`, and
 * Libro's cataloging. `set_term` is refused while the switch is on (propose a
 * synonym instead), and only Admins import.
 */

import {
  canonicalId,
  checkStaleAfter,
  deriveConceptId,
  isReservedId,
  withSources,
} from "@librocat/core/format";
import { THESAURUS_ID } from "@librocat/core/library";
import { lineDiff } from "@librocat/core/line-diff";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { sendEmail } from "./email";
import { authUserId, personId } from "./identity";
import { setApprovalsIn, setEditorApprovalsIn } from "./manage";
import { canWrite, pausedIn, type Role, roleIn } from "./membership";
import * as model from "./model";
import { nameOf, peopleOf } from "./people";
import { requireWorkspace } from "./workspaces";

const HOUR = 3_600_000;

/** What an agent sent: the fields of a change request (schema.ts proposals.change). */
export type Change = NonNullable<Doc<"proposals">["change"]>;

export type Request =
  | { kind: "add"; change: Change & { type: string; id?: string } }
  | { kind: "edit"; id: string; change: Change }
  | { kind: "delete"; id: string };

/** How a write is grouped: a new request (`request`), or one of the agent's own (`request_id`). */
export type Held = { request?: { title: string; message?: string }; request_id?: string };

/** How a request stands, for its agent and its page. */
export type State =
  | "waiting"
  | "changes_requested"
  | "out_of_date"
  | "approved"
  | "rejected"
  | "withdrawn";

// ---- what agents and people read ------------------------------------------

/** What a held write tells the agent. */
export const HELD_NOTE =
  "Waiting for approval in this library. It isn't searchable until it's approved.";

/** `decide` through an agent, while the library approves changes (or on a change request). */
export const DECIDE_ON_DASHBOARD =
  "This library approves changes on the dashboard: a person approves or rejects each one " +
  "there. An agent can't decide them (it may withdraw its own request).";

/** Anyone but an Admin deciding, while the library approves changes. */
export const ADMINS_DECIDE = "Waiting for an admin: only an admin of this library can decide this.";

/** Anyone who doesn't approve deciding, while Editors approve too. */
export const APPROVERS_DECIDE =
  "Waiting for someone who approves changes here: an admin, or an editor of this library.";

/** An Admin approving their own request while the library has other Admins. */
export const OWN_ADMIN =
  "You asked for this change, and this library has other admins: one of them approves it.";

/** An Editor approving their own request. */
export const OWN_EDITOR = "You asked for this change: an admin, or another editor, approves it.";

/** Someone withdrawing a request that isn't theirs. */
export const NOT_YOURS =
  "This request isn't yours to withdraw: only its own agent, or the person it was made for, can.";

/** Sending a request back without saying what to change. */
export const SEND_BACK_NOTE = "say what to change: the agent reads your note";

/** `set_term` while the library approves changes. */
export const SET_TERM_HELD =
  "This library approves changes, so an agent can't change its thesaurus. Propose a synonym " +
  "instead (`propose` with kind `synonym`), and an admin decides it on the dashboard.";

/** An import by anyone but an Admin, while the library approves changes. */
export const IMPORT_ADMINS = "This library approves changes, so only its admins can import.";

/** Why a request is out of date: the concept moved on since it was filed. */
export const CONFLICT = {
  changed:
    "This concept changed after the request was made, so it's out of date: its agent writes " +
    "it again from the current text, or you reject it.",
  gone:
    "This concept was deleted or renamed after the request was made, so it's out of date: " +
    "reject it.",
  taken:
    "A concept with this id was written after the request was made, so it's out of date: its " +
    "agent writes it again, or you reject it.",
} as const;
export type Conflict = keyof typeof CONFLICT;

/** What `update` with a `base` returns when the concept moved on since the agent read it. */
export const BASE_CONFLICT =
  "This concept changed since you read it, so nothing was written. Read it again " +
  "(`get_concept`), and write your change over the current text, passing its `updated_at` as `base`.";

/** Why an approved change can't be reverted. */
export const REVERT = {
  delete: "A deleted concept's history goes with it, so its deletion can't be undone here.",
  gone: "This concept was deleted or renamed since, so the change can't be reverted.",
  changed:
    "This concept changed after the request was approved, so it isn't reverted: restore an " +
    "older version from its history instead.",
  lost: "The version before this change is no longer kept, so it can't be restored.",
  untracked:
    "This change was approved before librocat recorded each revision's request, so it isn't " +
    "reverted here: restore an older version from its history instead.",
  open: "Only an approved change is reverted.",
} as const;

/** The longest reason, note, or message on a request. */
export const NOTE_MAX = 1_000;
/** The longest title of a request. */
export const TITLE_MAX = 120;
/** The most open changes one request holds: it is approved in one transaction. */
export const BATCH_MAX = 20;

/** An agent adding past BATCH_MAX. */
export const BATCH_FULL =
  `This request holds ${BATCH_MAX} changes, the most one request holds. Open a second ` +
  "request (`request` with its own title) for the rest.";

const siteUrl = () => (process.env.SITE_URL ?? "https://librocat.com").replace(/\/$/, "");

/** A change request's page on the dashboard (a change's, or a request of several). */
export const requestUrl = (id: Id<"proposals"> | Id<"changeRequests"> | string) =>
  `${siteUrl()}/dashboard/needs/approve/${id}`;

// ---- pure ------------------------------------------------------------------

/**
 * Whether a request can still be applied, from its `base` (the concept's
 * newest revision when it was filed; unset for an add of a new id) and the
 * concept's newest revision now (null: no such concept). Pure.
 */
export function conflictOf(
  p: { kind: model.ChangeKind; base?: number },
  latest: number | null,
): Conflict | null {
  if (p.kind === "add" && p.base === undefined) return latest === null ? null : "taken";
  if (latest === null) return "gone";
  return latest === p.base ? null : "changed";
}

/**
 * Who may approve a change request, as one rule. Admins approve; Editors
 * too when the library lets them (`editorApprovals`). Nobody approves their
 * own when someone else could: an Editor never, an Admin only as the
 * library's only Admin (else that library could approve nothing of its
 * Admin's). Returns why not, or null when they may. Pure.
 */
export function mayApprove(a: {
  role: Role | null;
  isRequester: boolean;
  editorApprovals: boolean;
  /** The library's Admins, its owner among them (read only when it matters). */
  admins: number;
}): string | null {
  const approver = a.role === "admin" || (a.role === "editor" && a.editorApprovals);
  if (!approver) return a.editorApprovals ? APPROVERS_DECIDE : ADMINS_DECIDE;
  if (!a.isRequester) return null;
  if (a.role === "editor") return OWN_EDITOR;
  return a.admins > 1 ? OWN_ADMIN : null;
}

/**
 * When to email those who approve that requests wait: now, or an hour
 * after the last such email; null while one is already on its way (`due`
 * within the hour). At most one an hour, and none goes unsent. Pure.
 */
export function noticeAt(now: number, last?: number, due?: number): number | null {
  if (due !== undefined && due > now - HOUR) return null;
  return last === undefined ? now : Math.max(now, last + HOUR);
}

/** How one change stands, in a word. Pure. */
export function standing(
  p: Pick<Doc<"proposals">, "status" | "userId" | "decidedBy"> & {
    state?: Doc<"proposals">["state"];
  },
): State {
  if (p.status === "open") return p.state ?? "waiting";
  if (p.status === "approved") return "approved";
  return p.userId && p.decidedBy === p.userId ? "withdrawn" : "rejected";
}

/**
 * How a request of one or several changes stands: open while any change
 * is (sent back, out of date, or waiting, in that order); else approved
 * if any was, withdrawn if all were, rejected otherwise. Pure.
 */
export function requestState(rows: Parameters<typeof standing>[0][]): State {
  const each = rows.map(standing);
  for (const s of ["changes_requested", "out_of_date", "waiting", "approved"] as const) {
    if (each.includes(s)) return s;
  }
  return each.length > 0 && each.every((s) => s === "withdrawn") ? "withdrawn" : "rejected";
}

/** Whether a concept moved on since an agent read it (`base`, its `updated_at`). Pure. */
export function movedOn(base: number | undefined, updatedAt: number | undefined): boolean {
  return base !== undefined && updatedAt !== undefined && base !== updatedAt;
}

/** The change without its unset fields, as stored. Pure. */
function defined(c: Record<string, unknown>): Change {
  return Object.fromEntries(Object.entries(c).filter(([, x]) => x !== undefined)) as Change;
}

const FIELD_NAMES: Record<string, string> = {
  stale_after: "review date",
  superseded_by: "replacement",
  new_id: "id",
  verify: "verification",
  related: "see also",
};

/** The line a request shows on the shelf: what it does, in a few words. Pure. */
export function reasonOf(kind: model.ChangeKind, title: string, change: Change, replace: boolean) {
  if (kind === "delete") return `Deletes "${title}".`;
  if (kind === "add") return replace ? `Rewrites "${title}" in full.` : `Adds "${title}".`;
  const fields = Object.keys(change).map((k) => FIELD_NAMES[k] ?? k);
  return `Changes the ${fields.join(", ")} of "${title}".`;
}

/** A reason, a note, or a message, trimmed and checked; undefined when none was given. Pure. */
export function checkNote(note: string | undefined): string | undefined {
  const n = note?.trim();
  if (!n) return undefined;
  if (n.length > NOTE_MAX) {
    throw new ConvexError(`keep it under ${NOTE_MAX.toLocaleString("en-US")} characters`);
  }
  return n;
}

/** A request's title, tidied, or why it can't be one. Pure. */
export function checkTitle(title: string): string {
  const t = title.replace(/\s+/g, " ").trim();
  if (!t) throw new ConvexError("give the request a title");
  if (t.length > TITLE_MAX)
    throw new ConvexError(`a request's title is at most ${TITLE_MAX} characters`);
  return t;
}

/** Whether a row was filed through this person's agent: the same person and the same agent. Pure. */
const sameAgent = (
  row: { userId?: string; client?: string },
  w: { userId?: string; client?: string },
) => !!w.userId && row.userId === w.userId && (row.client ?? null) === (w.client ?? null);

// ---- filing ------------------------------------------------------------------

/** This person's open request about `subject` through this agent, if any: a few rows by key. */
async function openRequestOf(
  ctx: QueryCtx,
  ws: Id<"workspaces">,
  subject: string,
  w: { userId?: string; client?: string },
): Promise<Doc<"proposals"> | null> {
  for (const kind of model.CHANGE_KINDS) {
    const rows = await ctx.db
      .query("proposals")
      .withIndex("by_workspace_key", (q) =>
        q.eq("workspaceId", ws).eq("kind", kind).eq("subject", subject),
      )
      .take(50);
    const mine = rows.find((r) => r.status === "open" && sameAgent(r, w));
    if (mine) return mine;
  }
  return null;
}

/** The changes of a request of several, oldest first (at most a few BATCH_MAX). */
async function batchRows(ctx: QueryCtx, batch: Id<"changeRequests">) {
  return await ctx.db
    .query("proposals")
    .withIndex("by_batch", (q) => q.eq("batch", batch))
    .take(BATCH_MAX * 5);
}

/** What `request_id` names, for the agent adding to it: its own, open, in this library. */
async function ownRequest(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  w: { by: string; userId?: string; client?: string },
  id: string,
): Promise<{ batch: Doc<"changeRequests"> | null; single: Doc<"proposals"> | null }> {
  const missing = new ConvexError(
    `no open request ${id} of yours here: see \`review_shelf\`'s \`your_requests\``,
  );
  const bid = ctx.db.normalizeId("changeRequests", id);
  if (bid) {
    const b = await ctx.db.get(bid);
    if (!b || b.workspaceId !== ws._id || !sameAgent(b, w)) throw missing;
    if (!(await batchRows(ctx, bid)).some((r) => r.status === "open")) {
      throw new ConvexError(`request ${id} is decided already: open a new one with \`request\``);
    }
    return { batch: b, single: null };
  }
  const pid = ctx.db.normalizeId("proposals", id);
  const p = pid ? await ctx.db.get(pid) : null;
  if (!p || p.workspaceId !== ws._id || !model.isChangeKind(p.kind) || !sameAgent(p, w)) {
    throw missing;
  }
  if (p.batch) return await ownRequest(ctx, ws, w, p.batch);
  if (p.status !== "open") {
    throw new ConvexError(`request ${id} is decided already: open a new one with \`request\``);
  }
  return { batch: null, single: p };
}

/** A new request of several, with the agent's title and message. */
async function newBatch(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  w: { by: string; userId?: string; client?: string },
  title: string,
  message?: string,
) {
  const id = await ctx.db.insert("changeRequests", {
    workspaceId: ws._id,
    title: checkTitle(title),
    ...(checkNote(message) ? { message: checkNote(message) } : {}),
    by: w.by,
    ...(w.userId ? { userId: w.userId } : {}),
    ...(w.client ? { client: w.client } : {}),
    updatedAt: Date.now(),
  });
  return (await ctx.db.get(id)) as Doc<"changeRequests">;
}

/**
 * File an agent's write as a change request, checked as the write would be,
 * alone or in a request of several (`held`). Returns what the agent is told:
 * the concept's id, the change and its request, the request's page, and
 * that it waits.
 */
export async function requestChange(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  writer: model.Writer,
  req: Request,
  opts: { duplicates?: boolean; held?: Held } = {},
) {
  const w = typeof writer === "string" ? { by: writer } : writer;
  let subject: string;
  let base: number | undefined;
  let change: Change;
  let title: string;
  let replace = false;
  let duplicates: Doc<"concepts">[] = [];
  if (req.kind === "add") {
    // The id is the request's subject, derived now as the write would derive it.
    const { id: _id, ...sent } = req.change;
    change = defined(sent);
    const cid = await deriveConceptId(
      req.change,
      async (id) =>
        (await model.getByCid(ctx, ws._id, id)) !== null ||
        (await model.tombstoneRow(ctx, ws._id, id)) !== null,
    );
    const existing = await model.getByCid(ctx, ws._id, cid);
    if (!existing) {
      const room = await model.roomOf(ctx, ws);
      if (ws.conceptCount + 1 > room.concepts) {
        throw new Error(
          `concept quota reached: the library has ${ws.conceptCount} of ${room.concepts} ` +
            "concepts. Delete concepts to make room.",
        );
      }
    }
    const { stale_after, sources, superseded_by: _s, new_id: _n, verify: _v, ...fields } = change;
    await model.prepareWrite(
      ctx,
      ws,
      cid,
      {
        ...fields,
        type: fields.type ?? "Note",
        extra: {
          supersededBy: null,
          stale_after: stale_after ? checkStaleAfter(stale_after) : null,
          sources: withSources(null, sources ?? []),
        },
      },
      existing,
    );
    if (existing) base = (await model.latestSeq(ctx, ws._id, cid)) ?? undefined;
    else if (opts.duplicates && cid !== THESAURUS_ID) {
      duplicates = await model.wordNeighbors(
        ctx,
        ws._id,
        { cid, title: change.title, description: change.description },
        await model.thesaurusOf(ctx, ws._id),
        model.POSSIBLE_DUPLICATES,
      );
    }
    subject = cid;
    replace = existing !== null;
    title = change.title || existing?.title || cid;
  } else {
    const existing = await model.getByCid(ctx, ws._id, req.id);
    if (!existing) throw await model.notFound(ctx, ws._id, req.id);
    subject = existing.cid;
    title = existing.title || existing.cid;
    change = {};
    if (req.kind === "edit") {
      change = defined(req.change);
      const { new_id, ...patch } = change;
      let at = subject;
      if (new_id !== undefined) {
        const to = canonicalId(new_id);
        if (to === subject) delete change.new_id;
        else {
          if (isReservedId(to))
            throw new Error(`concept id '${to}' maps to an OKF-reserved filename`);
          if (subject === THESAURUS_ID || to === THESAURUS_ID) {
            throw new Error("'thesaurus' is the tag vocabulary and cannot be renamed");
          }
          if (await model.getByCid(ctx, ws._id, to))
            throw new Error(`concept already exists: ${to}`);
          change.new_id = to;
          at = to;
        }
      }
      if (Object.keys(patch).length > 0) {
        const merged = await model.updateArgs(ctx, ws, existing, patch, w);
        await model.prepareWrite(ctx, ws, at, merged, existing);
      }
      if (Object.keys(change).length === 0) {
        throw new Error("nothing to change: pass the fields to change");
      }
    }
    base = (await model.latestSeq(ctx, ws._id, subject)) ?? undefined;
  }

  // Which request it joins: one of the agent's own, a new one, or none (a request of its own).
  const held = opts.held ?? {};
  let batch: Doc<"changeRequests"> | null = null;
  let mine: Doc<"proposals"> | null = null;
  if (held.request_id) {
    const own = await ownRequest(ctx, ws, w, held.request_id);
    batch = own.batch;
    if (own.single) {
      if (own.single.subject === subject) mine = own.single;
      else {
        // A request of its own gains a second change: it becomes a request of several.
        batch = await newBatch(
          ctx,
          ws,
          w,
          held.request?.title ?? own.single.reason,
          held.request?.message,
        );
        await ctx.db.patch(own.single._id, { batch: batch._id });
      }
    }
    if (batch && held.request) {
      const message = checkNote(held.request.message);
      await ctx.db.patch(batch._id, {
        title: checkTitle(held.request.title),
        ...(message !== undefined ? { message } : {}),
      });
    }
  } else if (held.request) {
    batch = await newBatch(ctx, ws, w, held.request.title, held.request.message);
  }
  const siblings = batch ? await batchRows(ctx, batch._id) : [];
  mine ??=
    siblings.find((r) => r.status === "open" && r.subject === subject && sameAgent(r, w)) ??
    (w.userId ? await openRequestOf(ctx, ws._id, subject, w) : null);
  const inBatch = batch !== null && mine?.batch === batch._id;
  if (batch && !inBatch && siblings.filter((r) => r.status === "open").length >= BATCH_MAX) {
    throw new ConvexError(BATCH_FULL);
  }

  const reason = reasonOf(req.kind, title, change, replace);
  const batchId = batch?._id ?? mine?.batch;
  const row = {
    workspaceId: ws._id,
    kind: req.kind,
    subject,
    reason,
    change,
    ...(base !== undefined ? { base } : {}),
    ...(batchId ? { batch: batchId } : {}),
    by: w.by,
    ...(w.userId ? { userId: w.userId } : {}),
    ...(w.client ? { client: w.client } : {}),
    status: "open" as const,
  };
  let request: Id<"proposals">;
  if (mine) {
    // A second write by the same agent replaces its open change, and sends it
    // back for review: a sent-back or out-of-date mark goes with the old one.
    await ctx.db.replace(mine._id, row);
    request = mine._id;
  } else {
    request = await ctx.db.insert("proposals", row);
  }
  if (batchId) {
    // Written again, the whole request is back for review.
    for (const r of batch ? siblings : await batchRows(ctx, batchId)) {
      if (r._id !== request && r.status === "open" && r.state === "changes_requested") {
        await ctx.db.patch(r._id, { state: undefined, note: undefined });
      }
    }
    await ctx.db.patch(batchId, { updatedAt: Date.now() });
  }
  await scheduleNotice(ctx, ws._id);
  const requestTitle = batchId ? ((await ctx.db.get(batchId))?.title ?? reason) : reason;
  return {
    id: subject,
    proposed: true as const,
    request,
    // The request to add to (`request_id`), its title, and its page.
    request_id: batchId ?? request,
    title: requestTitle,
    url: requestUrl(batchId ?? request),
    note: HELD_NOTE,
    ...(mine ? { replaced: "your earlier request for this concept" } : {}),
    ...(duplicates.length
      ? {
          possible_duplicates: duplicates.map((d) => ({
            id: d.cid,
            title: d.title ?? null,
            description: d.description ?? null,
          })),
        }
      : {}),
  };
}

// ---- approving ----------------------------------------------------------------

/** Whether a request can be applied now, and if not, why. */
export async function conflictFor(ctx: QueryCtx, ws: Doc<"workspaces">, p: Doc<"proposals">) {
  if (!model.isChangeKind(p.kind)) return null;
  return conflictOf({ kind: p.kind, base: p.base }, await model.latestSeq(ctx, ws._id, p.subject));
}

/** A write a change asks for, made now by `writer`: delete, add (in full), or edit (a move, then fields). */
async function applyWrite(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  kind: model.ChangeKind,
  subject: string,
  c: Change,
  writer: model.Writer,
) {
  if (kind === "delete") {
    await model.deleteConcept(ctx, ws, subject);
    return;
  }
  if (kind === "add") {
    const { new_id: _n, superseded_by: _s, verify: _v, related: _r, ...fields } = c;
    await model.ingest(ctx, ws, { ...fields, type: fields.type ?? "Note", id: subject }, writer);
    return;
  }
  const { new_id, ...patch } = c;
  let id = subject;
  if (new_id && new_id !== id) id = (await model.rename(ctx, ws, id, new_id, writer)).id;
  if (Object.keys(patch).length > 0) await model.update(ctx, ws, id, patch, writer);
}

/**
 * Apply an approved change request: the write its agent asked for, made now
 * as its proposer, with the approver and the request on the revision.
 * Refused when the concept moved on since the request (conflictOf):
 * decideChanges checks first and marks it out of date instead.
 */
export async function applyChange(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  p: Doc<"proposals">,
  approver: string | undefined,
) {
  if (!model.isChangeKind(p.kind)) throw new Error("not a change request");
  const conflict = await conflictFor(ctx, ws, p);
  if (conflict) throw new ConvexError(CONFLICT[conflict]);
  const writer: model.Writer = {
    by: p.by ?? "agent",
    ...(p.userId ? { userId: p.userId } : {}),
    ...(p.client ? { client: p.client } : {}),
    // An imported request whose asker is no member here: their recorded name.
    ...(!p.userId && p.person ? { person: p.person } : {}),
    ...(approver ? { approvedBy: approver } : {}),
    request: p._id,
    ...(p.batch ? { batch: p.batch } : {}),
  };
  await applyWrite(ctx, ws, p.kind, p.subject, p.change ?? {}, writer);
}

/** The library's Admins, its owner among them, not paused: whether an Admin is its only one. */
async function adminCount(ctx: QueryCtx, ws: Doc<"workspaces">): Promise<number> {
  const rows = await ctx.db
    .query("members")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .take(200);
  const admins = new Set([ws.ownerId]);
  for (const m of rows) if (m.role === "admin" && !pausedIn(ws, m.userId)) admins.add(m.userId);
  return admins.size;
}

/** Why `userId` may not approve a request `requester` made here, or null when they may (mayApprove). */
export async function approverRefusal(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  userId: string | null | undefined,
  requester: string | null | undefined,
): Promise<string | null> {
  const role = userId ? await roleIn(ctx, ws, userId) : null;
  const isRequester = !!userId && userId === requester;
  return mayApprove({
    role,
    isRequester,
    editorApprovals: ws.editorApprovals === true,
    admins: role === "admin" && isRequester ? await adminCount(ctx, ws) : 1,
  });
}

/** What a request id names: a request of several (all its changes), or one change. */
export type Target = { batch: Doc<"changeRequests"> | null; rows: Doc<"proposals">[] };

/** The request an id names in this library, or null: a request of several's id, or a change's. */
export async function targetOf(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  id: string,
  /** A change's id names its whole request (the request's page), not the change alone. */
  whole = false,
): Promise<Target | null> {
  const bid = ctx.db.normalizeId("changeRequests", id);
  if (bid) {
    const b = await ctx.db.get(bid);
    if (!b || b.workspaceId !== ws._id) return null;
    return { batch: b, rows: await batchRows(ctx, bid) };
  }
  const pid = ctx.db.normalizeId("proposals", id);
  const p = pid ? await ctx.db.get(pid) : null;
  if (!p || p.workspaceId !== ws._id || !model.isChangeKind(p.kind)) return null;
  if (whole && p.batch) return await targetOf(ctx, ws, p.batch);
  return { batch: null, rows: [p] };
}

export type ChangeDecision = "approve" | "reject" | "send_back" | "withdraw";

/** Who decides: the person, and the agent when it comes through one. */
export type Decider = { userId?: string; client?: string; viaAgent: boolean };

/**
 * Decide a request, or one change of it: approve, reject (a reason
 * optional), send back (a note), or withdraw (its own agent, or the person
 * it was made for on the dashboard). Approving checks every change first:
 * any out of date marks those and applies none. The requester is emailed
 * the decision, unless they made it (`quiet`: the caller sends one email).
 */
export async function decideChanges(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  t: Target,
  decision: ChangeDecision,
  who: Decider,
  note?: string,
  opts: { quiet?: boolean } = {},
): Promise<{ status: State; conflict?: string; out_of_date?: string[] }> {
  const open = t.rows.filter((r) => r.status === "open");
  const first = t.rows[0];
  if (!first) throw new ConvexError("no such request");
  const requester = t.batch ? t.batch.userId : first.userId;
  const requesterClient = t.batch ? t.batch.client : first.client;
  const own = !!who.userId && requester === who.userId;
  // On the dashboard, rejecting one's own request is withdrawing it.
  if (decision === "reject" && own && !who.viaAgent) {
    const refusal = await approverRefusal(ctx, ws, who.userId, requester);
    if (refusal) decision = "withdraw";
  }
  if (decision === "withdraw") {
    const ok = own && (!who.viaAgent || (requesterClient ?? null) === (who.client ?? null));
    if (!ok) throw new ConvexError(NOT_YOURS);
  } else {
    if (who.viaAgent) throw new ConvexError(DECIDE_ON_DASHBOARD);
    const refusal = await approverRefusal(ctx, ws, who.userId, requester);
    if (refusal) throw new ConvexError(refusal);
  }
  const reason = checkNote(note);
  if (decision === "send_back" && !reason) throw new ConvexError(SEND_BACK_NOTE);
  if (open.length === 0) return { status: requestState(t.rows) };
  const decided = { decidedAt: Date.now(), decidedBy: who.userId ?? "unknown" };
  if (decision === "approve") {
    const late: { row: Doc<"proposals">; conflict: Conflict }[] = [];
    for (const r of open) {
      const c = await conflictFor(ctx, ws, r);
      if (c) late.push({ row: r, conflict: c });
    }
    if (late.length > 0) {
      for (const { row, conflict } of late) {
        await ctx.db.patch(row._id, { state: "out_of_date", conflict });
      }
      return {
        status: "out_of_date",
        conflict: CONFLICT[(late[0] as (typeof late)[number]).conflict],
        out_of_date: late.map((l) => l.row.subject),
      };
    }
    for (const r of [...open].sort((a, b) => a._creationTime - b._creationTime)) {
      await applyChange(ctx, ws, r, who.userId);
      await ctx.db.patch(r._id, {
        status: "approved",
        ...decided,
        state: undefined,
        conflict: undefined,
      });
    }
  } else if (decision === "send_back") {
    for (const r of open) await ctx.db.patch(r._id, { state: "changes_requested", note: reason });
  } else {
    for (const r of open) {
      await ctx.db.patch(r._id, {
        status: "dismissed",
        ...decided,
        ...(reason ? { note: reason } : {}),
      });
    }
  }
  const status: State =
    decision === "approve"
      ? "approved"
      : decision === "send_back"
        ? "changes_requested"
        : decision === "withdraw"
          ? "withdrawn"
          : "rejected";
  if (decision !== "withdraw" && !opts.quiet && requester && requester !== who.userId) {
    await tellRequester(ctx, ws, {
      userId: requester,
      decision,
      title: t.batch?.title ?? (t.rows.length === 1 ? first.reason : `${open.length} changes`),
      note: reason,
      url: requestUrl(t.batch?._id ?? first._id),
    });
  }
  return { status };
}

// ---- what agents see -----------------------------------------------------------

/**
 * A person's newest change requests (review_shelf `your_requests`), a
 * request of several as one: its title, message, how it stands, the note a
 * reviewer left, and each change. An open change found out of date is
 * marked so (`mark`, from a mutation), and returned that way.
 */
export async function requestsOf(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  userId: string,
  n = 20,
  mark?: (row: Doc<"proposals">, conflict: Conflict) => Promise<void>,
) {
  const rows = await ctx.db
    .query("proposals")
    .withIndex("by_workspace_user", (q) => q.eq("workspaceId", ws._id).eq("userId", userId))
    .order("desc")
    .take(n * 3);
  const groups = new Map<string, Doc<"proposals">[]>();
  for (const r of rows) {
    if (!model.isChangeKind(r.kind)) continue;
    const key = r.batch ?? r._id;
    if (!groups.has(key) && groups.size >= n) continue;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const out = [];
  for (const [key, group] of groups) {
    for (const [i, r] of group.entries()) {
      if (r.status !== "open" || r.state) continue;
      const c = await conflictFor(ctx, ws, r);
      if (!c) continue;
      if (mark) await mark(r, c);
      group[i] = { ...r, state: "out_of_date", conflict: c };
    }
    const first = group[group.length - 1] as Doc<"proposals">;
    const batch = first.batch ? await ctx.db.get(first.batch) : null;
    const note = group.find((r) => r.note)?.note;
    const decided = Math.max(0, ...group.map((r) => r.decidedAt ?? 0));
    out.push({
      request: key,
      title: batch?.title ?? first.reason,
      ...(batch?.message ? { message: batch.message } : {}),
      state: requestState(group),
      ...(note ? { note } : {}),
      created_at: first.recordedAt ?? first._creationTime,
      ...(decided > 0 && requestState(group) !== "waiting" ? { decided_at: decided } : {}),
      url: requestUrl(key),
      changes: [...group].reverse().map((r) => ({
        change: r._id,
        kind: r.kind,
        id: r.subject,
        ...(r.change?.new_id ? { new_id: r.change.new_id } : {}),
        state: standing(r),
        ...(r.status === "open" && r.conflict ? { conflict: CONFLICT[r.conflict] } : {}),
      })),
    });
  }
  return out;
}

/** How many of a person's requests are back with their agent: sent back, or out of date. */
export async function returnedTo(ctx: QueryCtx, ws: Id<"workspaces">, userId: string) {
  const rows = await ctx.db
    .query("proposals")
    .withIndex("by_workspace_user", (q) => q.eq("workspaceId", ws).eq("userId", userId))
    .order("desc")
    .take(60);
  const keys = new Set<string>();
  for (const r of rows) {
    if (r.status === "open" && r.state && model.isChangeKind(r.kind)) keys.add(r.batch ?? r._id);
  }
  return keys.size;
}

// ---- the switches ------------------------------------------------------------------

/**
 * Turn "Approve changes" on or off for the library the dashboard shows.
 * Admins only (manage.ts setApprovalsIn). This door is the person's: it
 * refuses an agent's token (personId); an Admin's agent asks through the
 * MCP's `manage_library` instead, which previews it first (mcp.ts manage).
 */
export const setApprovals = mutation({
  args: { enabled: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { enabled }) => {
    const ws = await requireWorkspace(ctx);
    const userId = await personId(ctx);
    if (!userId) throw new ConvexError("not signed in");
    await setApprovalsIn(ctx, ws, userId, enabled);
    return null;
  },
});

/** "Editors can approve too", on or off, for the library the dashboard shows: its Admins', in person. */
export const setEditorApprovals = mutation({
  args: { enabled: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { enabled }) => {
    const ws = await requireWorkspace(ctx);
    const userId = await personId(ctx);
    if (!userId) throw new ConvexError("not signed in");
    await setEditorApprovalsIn(ctx, ws, userId, enabled);
    return null;
  },
});

// ---- the dashboard ----------------------------------------------------------------

/** A value as one line, for the table of changed fields. Pure. */
function shown(x: unknown): string {
  if (x === undefined || x === null || x === "") return "";
  if (Array.isArray(x))
    return x.map((i) => (typeof i === "string" ? i : JSON.stringify(i))).join(", ");
  if (typeof x === "boolean") return x ? "yes" : "no";
  return typeof x === "string" ? x : JSON.stringify(x);
}

const LABELS: Record<string, string> = {
  type: "Type",
  title: "Title",
  description: "Description",
  tags: "Tags",
  status: "Status",
  stale_after: "Review date",
  sources: "Sources",
  superseded_by: "Replaced by",
  new_id: "Id",
  verify: "Checked it still holds",
  related: "See also",
};

/** The open change requests, oldest first, for the dashboard's list of them. */
export const waiting = query({
  args: {},
  handler: async (ctx) => {
    const ws = await requireWorkspace(ctx);
    return (await model.openChanges(ctx, ws._id)).map((p) => ({
      id: p._id,
      kind: p.kind as model.ChangeKind,
      subject: p.subject,
      reason: p.reason,
      client: p.client ?? null,
      at: p.recordedAt ?? p._creationTime,
    }));
  },
});

/** One change in full: its concept now, each field before and after, and its body before and after. */
async function changeDetail(ctx: QueryCtx, ws: Doc<"workspaces">, p: Doc<"proposals">) {
  const open = p.status === "open";
  const existing = await model.getByCid(ctx, ws._id, p.subject);
  const fm = (existing?.frontmatter ?? {}) as Record<string, unknown>;
  const before: Record<string, unknown> = existing
    ? {
        type: existing.type,
        title: existing.title,
        description: existing.description,
        tags: existing.tags,
        status: existing.status,
        stale_after: fm.stale_after,
        sources: fm.sources,
        superseded_by: fm.supersededBy,
        related: fm.related,
        new_id: existing.cid,
        verify: false,
      }
    : {};
  const c = (p.change ?? {}) as Record<string, unknown>;
  const fields = Object.keys(LABELS)
    .filter((k) => k in c)
    .map((k) => ({
      field: LABELS[k] as string,
      before: open ? shown(before[k]) : null,
      after: shown(c[k]),
    }))
    .filter((f) => f.before === null || f.before !== f.after);
  const oldBody = existing ? ((await model.bodyOf(ctx, ws._id, p.subject))?.body ?? "") : "";
  const newBody =
    p.kind === "delete" ? "" : typeof c.body === "string" ? c.body : p.kind === "add" ? "" : null;
  return {
    existing,
    title: (typeof c.title === "string" && c.title) || existing?.title || p.subject,
    fields,
    body:
      newBody === null
        ? null
        : { before: open || p.kind === "delete" ? oldBody : null, after: newBody },
  };
}

/**
 * One change request, for its page: who asked and through which agent, each
 * changed field (old and new), the body before and after, whether it can
 * be applied, and what the viewer may do. A change of a request of several
 * names it (`request`): deciding on the page decides the whole request.
 * Kept as it reads for the request page of today's tabs; `request` below
 * is the full view.
 */
export const view = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const ws = await requireWorkspace(ctx);
    const me = await authUserId(ctx);
    const t = await targetOf(ctx, ws, id);
    const p = t?.batch
      ? ([...t.rows].sort((a, b) => a._creationTime - b._creationTime)[0] ?? null)
      : (t?.rows[0] ?? null);
    if (!p) return null;
    const batch = t?.batch ?? (p.batch ? await ctx.db.get(p.batch) : null);
    const siblings = batch ? await batchRows(ctx, batch._id) : [p];
    const open = p.status === "open";
    const d = await changeDetail(ctx, ws, p);
    const conflict = open ? await conflictFor(ctx, ws, p) : null;
    const asker = p.userId ? await model.userById(ctx, p.userId) : null;
    const decider = p.decidedBy ? await model.userById(ctx, p.decidedBy) : null;
    const state = batch ? requestState(siblings) : standing(p);
    const canDecide =
      open && me !== null && (await approverRefusal(ctx, ws, me, p.userId)) === null;
    return {
      id: p._id,
      kind: p.kind as model.ChangeKind,
      subject: p.subject,
      title: d.title,
      exists: d.existing !== null,
      // As today's page reads it; `state` says more (sent back, out of date).
      status: (state === "changes_requested" || state === "out_of_date" ? "waiting" : state) as
        | "waiting"
        | "approved"
        | "rejected"
        | "withdrawn",
      state,
      reason: p.reason,
      // An imported request names people no member here is by their recorded text.
      person: asker?.email ?? p.person ?? null,
      agent: p.client ?? null,
      at: p.recordedAt ?? p._creationTime,
      decidedAt: p.decidedAt ?? null,
      decidedBy: decider?.email ?? p.decider ?? null,
      importedAt: p.importedAt ?? null,
      note: p.note ?? null,
      fields: d.fields,
      body: d.body,
      conflict: conflict ? CONFLICT[conflict] : null,
      canDecide,
      canWithdraw: open && !!me && p.userId === me && !canDecide,
      approvals: ws.approvals === true,
      // A request of several: deciding here decides all its changes.
      request: batch
        ? {
            id: batch._id,
            title: batch.title,
            message: batch.message ?? null,
            changes: siblings.filter((r) => r.status === "open").length,
          }
        : null,
    };
  },
});

/**
 * Whether an approved change can be reverted, and how: the write that
 * restores the version before it (a delete for an add of a new concept),
 * or why not. The concept must still be as the request left it (Libro's
 * cataloging since doesn't count).
 */
export async function revertPlan(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  p: Doc<"proposals">,
): Promise<{ request: Request; title: string } | { refused: string }> {
  if (p.status !== "approved") return { refused: REVERT.open };
  if (p.kind === "delete") return { refused: REVERT.delete };
  const cid = (p.kind === "edit" && p.change?.new_id) || p.subject;
  const row = await model.getByCid(ctx, ws._id, cid);
  if (!row) return { refused: REVERT.gone };
  const revs = await ctx.db
    .query("revisions")
    .withIndex("by_concept", (q) => q.eq("conceptId", row._id))
    .order("desc")
    .take(20);
  if (!revs.some((r) => r.request === p._id)) return { refused: REVERT.untracked };
  let i = 0;
  while (revs[i]?.kind === "index") i++;
  if (revs[i]?.request !== p._id) return { refused: REVERT.changed };
  while (revs[i]?.request === p._id) i++;
  const prior = revs[i];
  const title = row.title || row.cid;
  if (!prior) {
    const created = revs[i - 1];
    if (p.kind === "add" && created?.kind === "create" && created.seq === 1) {
      return { request: { kind: "delete", id: cid }, title };
    }
    return { refused: REVERT.lost };
  }
  const fm = (prior.frontmatter ?? {}) as Record<string, unknown>;
  const str = (x: unknown) => (typeof x === "string" ? x : "");
  const list = (x: unknown) =>
    Array.isArray(x)
      ? x
          .map((s) => (typeof s === "string" ? s : str((s as { resource?: unknown })?.resource)))
          .filter(Boolean)
      : [];
  const change: Change = {
    type: str(fm.type) || row.type,
    title: str(fm.title),
    description: str(fm.description),
    tags: list(fm.tags),
    status: str(fm.status) || "stable",
    body: prior.body,
    stale_after: str(fm.stale_after),
    sources: list(fm.sources),
    superseded_by: str(fm.supersededBy),
    related: list(fm.related),
    ...(prior.cid !== cid ? { new_id: prior.cid } : {}),
  };
  return { request: { kind: "edit", id: cid, change }, title };
}

/**
 * Revert an approved change, or every change of an approved request: each
 * concept back to its version before it, as a new revision. Through the
 * same rules as any write: while the library approves changes, someone who
 * may approve reverts at once, anyone else files a request. Refused, saying
 * why, when a concept changed since (revertPlan).
 */
export async function revertIn(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  userId: string,
  id: string,
): Promise<{ reverted: string[] } | { requested: true; request_id: string; url: string }> {
  const t = await targetOf(ctx, ws, id);
  if (!t) throw new ConvexError("no such request");
  const approved = t.rows.filter((r) => r.status === "approved");
  if (approved.length === 0) throw new ConvexError(REVERT.open);
  const plans = [];
  for (const r of approved) {
    const plan = await revertPlan(ctx, ws, r);
    if ("refused" in plan) throw new ConvexError(plan.refused);
    plans.push(plan);
  }
  const writer = { by: "human", userId };
  const direct = !ws.approvals || (await approverRefusal(ctx, ws, userId, null)) === null;
  if (direct) {
    for (const { request } of plans) {
      if (request.kind === "delete") await applyWrite(ctx, ws, "delete", request.id, {}, writer);
      else if (request.kind === "edit") {
        await applyWrite(ctx, ws, "edit", request.id, request.change, writer);
      }
    }
    return { reverted: plans.map((p) => ("id" in p.request ? p.request.id : "")) };
  }
  const name = t.batch?.title ?? plans[0]?.title ?? "a change";
  let held: Held = { request: { title: `Revert: ${name}`.slice(0, TITLE_MAX) } };
  let filed: Awaited<ReturnType<typeof requestChange>> | null = null;
  for (const { request } of plans) {
    filed = await requestChange(ctx, ws, writer, request, { held });
    held = { request_id: filed.request_id };
  }
  const f = filed as NonNullable<typeof filed>;
  return { requested: true, request_id: f.request_id, url: f.url };
}

/** Undo an approved change, or a whole approved request, on the dashboard (revertIn). */
export const revert = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const ws = await requireWorkspace(ctx);
    const userId = await personId(ctx);
    if (!userId) throw new ConvexError("not signed in");
    if (!(await canWrite(ctx, ws, userId))) {
      throw new ConvexError("Readers only read: an admin or an editor reverts a change.");
    }
    return await revertIn(ctx, ws, userId, id);
  },
});

/**
 * Decide a change request on the dashboard: a request of several (its id),
 * or one change of it (the change's id): approve, reject (a reason
 * optional), send back (a note), or withdraw your own. An out-of-date
 * request comes back `out_of_date` with why, nothing applied.
 */
export const decide = mutation({
  args: {
    id: v.string(),
    decision: v.union(
      v.literal("approve"),
      v.literal("reject"),
      v.literal("send_back"),
      v.literal("withdraw"),
    ),
    note: v.optional(v.string()),
  },
  handler: async (ctx, { id, decision, note }) => {
    const ws = await requireWorkspace(ctx);
    const identity = await ctx.auth.getUserIdentity();
    const userId = identity?.subject;
    if (!userId) throw new ConvexError("not signed in");
    const t = await targetOf(ctx, ws, id);
    if (!t) throw new ConvexError("no such request");
    return await decideChanges(
      ctx,
      ws,
      t,
      decision,
      { userId, viaAgent: typeof identity?.azp === "string" },
      note,
    );
  },
});

/**
 * A change request in full, for the request page: a request of several
 * (by its id, or any of its changes' ids) or a request of one change. Who
 * asked and through which agent, the agent's title and message, how it
 * stands, the reviewer's note, what the viewer may do, and each change:
 * its concept, the fields before and after, and the body's line diff with
 * the words changed inside each line.
 */
export const request = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const ws = await requireWorkspace(ctx);
    const identity = await ctx.auth.getUserIdentity();
    const me = identity?.subject ?? null;
    const t = await targetOf(ctx, ws, id, true);
    if (!t) return null;
    const rows = [...t.rows]
      .sort((a, b) => a._creationTime - b._creationTime)
      .slice(0, BATCH_MAX * 2);
    const first = rows[0];
    if (!first) return null;
    const requester = t.batch?.userId ?? first.userId;
    const client = t.batch?.client ?? first.client ?? null;
    const changes = [];
    let revertRefused: string | null = null;
    let revertible = false;
    const detected: Doc<"proposals">[] = [];
    for (const p of rows) {
      const open = p.status === "open";
      const d = await changeDetail(ctx, ws, p);
      const conflict = open ? (p.conflict ?? (await conflictFor(ctx, ws, p))) : null;
      const row = conflict && open && !p.state ? { ...p, state: "out_of_date" as const } : p;
      detected.push(row);
      let revert: string | null = null;
      if (p.status === "approved") {
        const plan = await revertPlan(ctx, ws, p);
        revert = "refused" in plan ? plan.refused : null;
        if (revert) revertRefused ??= revert;
        else revertible = true;
      }
      changes.push({
        id: p._id,
        kind: p.kind as model.ChangeKind,
        concept: { id: p.subject, title: d.title, exists: d.existing !== null },
        new_id: p.change?.new_id ?? null,
        reason: p.reason,
        state: standing(row),
        conflict: conflict ? CONFLICT[conflict] : null,
        fields: d.fields,
        body: d.body
          ? { ...d.body, diff: lineDiff(d.body.before ?? "", d.body.after, { words: true }) }
          : null,
        // Why this change can't be reverted, when it's approved and can't.
        revert_refused: revert,
      });
    }
    const state = requestState(detected);
    const open = state === "waiting" || state === "changes_requested" || state === "out_of_date";
    const viaAgent = typeof identity?.azp === "string";
    const approver =
      me && !viaAgent ? (await approverRefusal(ctx, ws, me, requester)) === null : false;
    const people = await peopleOf(
      ctx,
      [requester, first.decidedBy].filter((x): x is string => !!x),
    );
    const decidedAt = Math.max(0, ...rows.map((r) => r.decidedAt ?? 0));
    const decider = rows.find((r) => r.decidedBy)?.decidedBy;
    return {
      id: t.batch?._id ?? first._id,
      title: t.batch?.title ?? first.reason,
      message: t.batch?.message ?? null,
      state,
      requester: {
        name: requester ? nameOf(people.get(requester)) : (first.person ?? "Someone"),
        client,
      },
      created: Math.min(...rows.map((r) => r.recordedAt ?? r._creationTime)),
      decided: decidedAt > 0 && !open ? decidedAt : null,
      decided_by: decider && !open ? nameOf(people.get(decider)) : null,
      note: rows.find((r) => r.note)?.note ?? null,
      can_approve: approver && state === "waiting",
      can_reject: approver && open,
      can_send_back: approver && (state === "waiting" || state === "out_of_date"),
      can_withdraw: open && !!me && requester === me,
      can_revert:
        !viaAgent && !!me && revertible && revertRefused === null && (await canWrite(ctx, ws, me)),
      revert_refused: revertRefused,
      approvals: ws.approvals === true,
      editor_approvals: ws.editorApprovals === true,
      changes,
    };
  },
});

// ---- telling people ----------------------------------------------------------------

/** Schedule the email to those who approve, unless one is on its way (noticeAt). */
export async function scheduleNotice(ctx: MutationCtx, workspaceId: Id<"workspaces">) {
  const ws = await ctx.db.get(workspaceId);
  if (!ws) return;
  const now = Date.now();
  const at = noticeAt(now, ws.approvalNoticeAt, ws.approvalNoticeDue);
  if (at === null) return;
  await ctx.db.patch(ws._id, { approvalNoticeDue: at });
  await ctx.scheduler.runAt(at, internal.changes.noticeApprovers, { workspaceId });
}

/** The newest titles the notice lists. */
const NOTICE_TITLES = 5;

/**
 * The notice is going out: mark it sent, and return who gets it (Admins,
 * and Editors when they approve too, whose report email isn't off) and
 * what waits; null when nothing does.
 */
export const claimNotice = internalMutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }) => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return null;
    await ctx.db.patch(ws._id, { approvalNoticeDue: undefined, approvalNoticeAt: Date.now() });
    const open = (await model.openChanges(ctx, workspaceId)).filter((p) => !p.state);
    if (open.length === 0) return null;
    const titles: string[] = [];
    const seen = new Set<string>();
    let count = 0;
    for (const p of [...open].reverse()) {
      const key = p.batch ?? p._id;
      if (seen.has(key)) continue;
      seen.add(key);
      count += 1;
      if (titles.length >= NOTICE_TITLES) continue;
      const batch = p.batch ? await ctx.db.get(p.batch) : null;
      titles.push(batch?.title ?? p.reason);
    }
    const members = await ctx.db
      .query("members")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
      .take(200);
    const recipients: { memberId: Id<"members">; email: string }[] = [];
    for (const m of members) {
      const approves =
        m.userId === ws.ownerId ||
        m.role === "admin" ||
        (m.role === "member" && ws.editorApprovals === true);
      if (!approves || m.reportEmail === false || pausedIn(ws, m.userId)) continue;
      const user = await model.userById(ctx, m.userId);
      if (user?.email) recipients.push({ memberId: m._id, email: user.email });
    }
    return {
      library: ws.name,
      recipients,
      count,
      titles,
      url: `${siteUrl()}/dashboard/needs/approve`,
    };
  },
});

/** The notice as an email. Pure. */
export function renderNotice(d: {
  library: string;
  count: number;
  titles: string[];
  url: string;
  unsubscribeUrl: string;
}) {
  const many = d.count === 1 ? "A change request waits" : `${d.count} change requests wait`;
  const text = [
    `${many} for approval in ${d.library}. The newest:`,
    "",
    ...d.titles.map((t) => `- ${t}`),
    "",
    `None is searchable until it's approved. Approve, send back, or reject them: ${d.url}`,
    "",
    "librocat sends this at most once an hour, while change requests wait. Stop these " +
      `emails: ${d.unsubscribeUrl}`,
  ].join("\n");
  return {
    subject:
      d.count === 1
        ? `A change is waiting for your approval in ${d.library}`
        : `${d.count} changes are waiting for your approval in ${d.library}`,
    text,
  };
}

/** Email those who approve that change requests wait (scheduleNotice). */
export const noticeApprovers = internalAction({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }): Promise<{ sent: number }> => {
    const d = await ctx.runMutation(internal.changes.claimNotice, { workspaceId });
    if (!d) return { sent: 0 };
    let sent = 0;
    for (const r of d.recipients) {
      const unsubscribeUrl: string | null = await ctx.runQuery(internal.report.unsubscribeLink, {
        memberId: r.memberId,
      });
      // No signing secret, no way to unsubscribe: do not send (as the report).
      if (!unsubscribeUrl) continue;
      try {
        await sendEmail({
          to: r.email,
          ...renderNotice({ ...d, unsubscribeUrl }),
          headers: {
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        });
        sent += 1;
      } catch (exc) {
        const error = exc instanceof Error ? exc.message : String(exc);
        console.warn(JSON.stringify({ approvalNotice: { workspaceId, error } }));
      }
    }
    return { sent };
  },
});

/**
 * Kept for jobs scheduled before the hourly notice (2026-12-02): it sends
 * that notice now. Remove after 2026-12-16.
 */
export const noticeAdmins = internalAction({
  args: { workspaceId: v.id("workspaces"), request: v.id("proposals") },
  handler: async (ctx, { workspaceId }): Promise<{ sent: number }> =>
    await ctx.runAction(internal.changes.noticeApprovers, { workspaceId }),
});

/** Email the requester a decision, after this transaction commits. */
async function tellRequester(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  d: {
    userId: string;
    decision: "approve" | "reject" | "send_back";
    title: string;
    note?: string;
    url: string;
  },
) {
  await ctx.scheduler.runAfter(0, internal.changes.sendDecision, {
    workspaceId: ws._id,
    ...d,
    ...(d.note ? { note: d.note } : {}),
  });
}

/** Tell each requester of a group approved at once, in one email each. */
export async function tellApproved(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  rows: Doc<"proposals">[],
  approver: string | undefined,
) {
  const by = new Map<string, Doc<"proposals">[]>();
  for (const r of rows) {
    if (!r.userId || r.userId === approver) continue;
    by.set(r.userId, [...(by.get(r.userId) ?? []), r]);
  }
  for (const [userId, mine] of by) {
    const one = mine.length === 1 ? (mine[0] as Doc<"proposals">) : null;
    await tellRequester(ctx, ws, {
      userId,
      decision: "approve",
      title: one ? one.reason : `${mine.length} changes`,
      url: one ? requestUrl(one._id) : `${siteUrl()}/dashboard/needs/approve`,
    });
  }
}

/** Who gets a decision email: a member here whose report email isn't off; null for anyone else. */
export const requesterData = internalQuery({
  args: { workspaceId: v.id("workspaces"), userId: v.string() },
  handler: async (ctx, { workspaceId, userId }) => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return null;
    const m = (
      await ctx.db
        .query("members")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
        .take(200)
    ).find((x) => x.userId === userId);
    if (!m || m.reportEmail === false) return null;
    const user = await model.userById(ctx, userId);
    return user?.email ? { library: ws.name, memberId: m._id, email: user.email } : null;
  },
});

/** A decision as an email to the person who asked. Pure. */
export function renderDecision(d: {
  library: string;
  decision: "approve" | "reject" | "send_back";
  title: string;
  note?: string;
  url: string;
  unsubscribeUrl: string;
}) {
  const what =
    d.decision === "approve"
      ? "was approved: it's in the library now."
      : d.decision === "reject"
        ? "was rejected."
        : "was sent back for changes. Your agent sees the note in `review_shelf` and can send it again.";
  const subject =
    d.decision === "approve"
      ? `Your change was approved in ${d.library}`
      : d.decision === "reject"
        ? `Your change was rejected in ${d.library}`
        : `Your change was sent back in ${d.library}`;
  const text = [
    `Your change request "${d.title}" in ${d.library} ${what}`,
    ...(d.note ? ["", `The note: ${d.note}`] : []),
    "",
    `See it: ${d.url}`,
    "",
    `librocat sends this when someone decides a change you asked for. Stop these emails: ${d.unsubscribeUrl}`,
  ].join("\n");
  return { subject, text };
}

/** Send one decision email (tellRequester). */
export const sendDecision = internalAction({
  args: {
    workspaceId: v.id("workspaces"),
    userId: v.string(),
    decision: v.union(v.literal("approve"), v.literal("reject"), v.literal("send_back")),
    title: v.string(),
    note: v.optional(v.string()),
    url: v.string(),
  },
  handler: async (ctx, { workspaceId, userId, ...d }): Promise<{ sent: boolean }> => {
    const r = await ctx.runQuery(internal.changes.requesterData, { workspaceId, userId });
    if (!r) return { sent: false };
    const unsubscribeUrl: string | null = await ctx.runQuery(internal.report.unsubscribeLink, {
      memberId: r.memberId,
    });
    if (!unsubscribeUrl) return { sent: false };
    try {
      await sendEmail({
        to: r.email,
        ...renderDecision({ ...d, library: r.library, unsubscribeUrl }),
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
      return { sent: true };
    } catch (exc) {
      const error = exc instanceof Error ? exc.message : String(exc);
      console.warn(JSON.stringify({ decisionEmail: { workspaceId, error } }));
      return { sent: false };
    }
  },
});
