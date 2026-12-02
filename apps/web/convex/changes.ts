/**
 * Change requests: "Approve changes", a library's switch (Settings ›
 * General, its Admins only). While it's on, every agent write that changes
 * a concept (`ingest`, `update`, `delete` through the MCP, convex/mcp.ts)
 * waits here as a change request, on Libro's shelf, and only an Admin
 * approves it, on the dashboard. Off by default, on every plan.
 *
 * - Filing (`requestChange`) runs the same checks a write does (model.ts
 *   checkWrite), so the agent hears of a mistake when it proposes. One open
 *   request per person per concept: a second write by the same person
 *   replaces the first.
 * - Approving (`applyChange`, from libro.ts decideProposal) makes the write
 *   then, as its proposer (their agent is its author), with the Admin who
 *   approved it on the revision (`approvedBy`). If the concept changed
 *   after the request was filed (`base`), or is gone, or an add's id was
 *   taken meanwhile, approval is refused: the request is rejected, and the
 *   agent proposes again from the current text. No three-way merge.
 * - Rejecting is dismissing, with an optional reason (`note`) the agent
 *   reads in `review_shelf`'s `your_requests`.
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
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalAction,
  internalQuery,
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { sendEmail } from "./email";
import { authUserId, personId } from "./identity";
import { setApprovalsIn } from "./manage";
import { pausedIn, roleIn } from "./membership";
import * as model from "./model";
import { requireWorkspace } from "./workspaces";

const DAY = 86_400_000;

/** What an agent sent: the fields of a change request (schema.ts proposals.change). */
export type Change = NonNullable<Doc<"proposals">["change"]>;

export type Request =
  | { kind: "add"; change: Change & { type: string; id?: string } }
  | { kind: "edit"; id: string; change: Change }
  | { kind: "delete"; id: string };

// ---- what agents and people read ------------------------------------------

/** What a held write tells the agent. */
export const HELD_NOTE =
  "Waiting for an admin of this library to approve it. It isn't searchable until then.";

/** `decide` through an agent, while the library approves changes (or on a change request). */
export const DECIDE_ON_DASHBOARD =
  "This library approves changes on the dashboard: an admin approves or rejects each one " +
  "there. An agent can't decide them.";

/** Anyone but an Admin deciding, while the library approves changes. */
export const ADMINS_DECIDE = "Waiting for an admin: only an admin of this library can decide this.";

/** `set_term` while the library approves changes. */
export const SET_TERM_HELD =
  "This library approves changes, so an agent can't change its thesaurus. Propose a synonym " +
  "instead (`propose` with kind `synonym`), and an admin decides it on the dashboard.";

/** An import by anyone but an Admin, while the library approves changes. */
export const IMPORT_ADMINS = "This library approves changes, so only its admins can import.";

/** Why an approval is refused: the concept moved on since the request. */
export const CONFLICT = {
  changed:
    "This concept changed after the request was made. Reject it, and the agent can propose " +
    "again from the current text.",
  gone: "This concept was deleted or renamed after the request was made. Reject it.",
  taken:
    "A concept with this id was written after the request was made. Reject it, and the agent " +
    "can propose again.",
} as const;
export type Conflict = keyof typeof CONFLICT;

/** The longest reason an Admin gives for rejecting a request. */
export const NOTE_MAX = 1_000;

const siteUrl = () => (process.env.SITE_URL ?? "https://librocat.com").replace(/\/$/, "");

/** A change request's page on the dashboard. */
export const requestUrl = (id: Id<"proposals"> | string) => `${siteUrl()}/dashboard/libro/${id}`;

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

// ---- filing ------------------------------------------------------------------

/** This person's open request about `subject`, if any: a few rows by key, kind by kind. */
async function openRequestOf(
  ctx: QueryCtx,
  ws: Id<"workspaces">,
  subject: string,
  userId: string,
): Promise<Doc<"proposals"> | null> {
  for (const kind of model.CHANGE_KINDS) {
    const rows = await ctx.db
      .query("proposals")
      .withIndex("by_workspace_key", (q) =>
        q.eq("workspaceId", ws).eq("kind", kind).eq("subject", subject),
      )
      .take(50);
    const mine = rows.find((r) => r.status === "open" && r.userId === userId);
    if (mine) return mine;
  }
  return null;
}

/**
 * File an agent's write as a change request, checked as the write would be.
 * Returns what the agent is told: the concept's id, the request, its page,
 * and that it waits.
 */
export async function requestChange(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  writer: model.Writer,
  req: Request,
  opts: { duplicates?: boolean } = {},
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

  const reason = reasonOf(req.kind, title, change, replace);
  const mine = w.userId ? await openRequestOf(ctx, ws._id, subject, w.userId) : null;
  let request: Id<"proposals">;
  if (mine) {
    // A second write by the same person replaces their open request.
    await ctx.db.replace(mine._id, {
      workspaceId: ws._id,
      kind: req.kind,
      subject,
      reason,
      change,
      ...(base !== undefined ? { base } : {}),
      by: w.by,
      ...(w.userId ? { userId: w.userId } : {}),
      ...(w.client ? { client: w.client } : {}),
      status: "open",
    });
    request = mine._id;
  } else {
    const waiting = (await model.openChanges(ctx, ws._id, 1)).length > 0;
    request = await ctx.db.insert("proposals", {
      workspaceId: ws._id,
      kind: req.kind,
      subject,
      reason,
      change,
      ...(base !== undefined ? { base } : {}),
      by: w.by,
      ...(w.userId ? { userId: w.userId } : {}),
      ...(w.client ? { client: w.client } : {}),
      status: "open",
    });
    if (!waiting) await noticeOnce(ctx, ws, request);
  }
  return {
    id: subject,
    proposed: true as const,
    request,
    url: requestUrl(request),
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

/**
 * Apply an approved change request: the write its agent asked for, made now
 * as its proposer, with the approving Admin on the revision. Refused when
 * the concept moved on since the request (conflictOf).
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
  };
  const c = p.change ?? {};
  if (p.kind === "delete") {
    await model.deleteConcept(ctx, ws, p.subject);
    return;
  }
  if (p.kind === "add") {
    const { new_id: _n, superseded_by: _s, verify: _v, related: _r, ...fields } = c;
    await model.ingest(ctx, ws, { ...fields, type: fields.type ?? "Note", id: p.subject }, writer);
    return;
  }
  const { new_id, ...patch } = c;
  let id = p.subject;
  if (new_id && new_id !== id) id = (await model.rename(ctx, ws, id, new_id, writer)).id;
  if (Object.keys(patch).length > 0) await model.update(ctx, ws, id, patch, writer);
}

/** A rejection's reason, trimmed and checked; undefined when none was given. */
export function checkNote(note: string | undefined): string | undefined {
  const n = note?.trim();
  if (!n) return undefined;
  if (n.length > NOTE_MAX) {
    throw new ConvexError(`keep the reason under ${NOTE_MAX.toLocaleString("en-US")} characters`);
  }
  return n;
}

// ---- what agents see -----------------------------------------------------------

/** How a request stands, in a word, for its agent. Pure. */
export function standing(p: Pick<Doc<"proposals">, "status" | "userId" | "decidedBy">) {
  if (p.status === "open") return "waiting";
  if (p.status === "approved") return "approved";
  return p.userId && p.decidedBy === p.userId ? "withdrawn" : "rejected";
}

/** A person's newest change requests (review_shelf `your_requests`). */
export async function requestsOf(ctx: QueryCtx, ws: Id<"workspaces">, userId: string, n = 20) {
  const rows = await ctx.db
    .query("proposals")
    .withIndex("by_workspace_user", (q) => q.eq("workspaceId", ws).eq("userId", userId))
    .order("desc")
    .take(n * 3);
  return rows
    .filter((r) => model.isChangeKind(r.kind))
    .slice(0, n)
    .map((r) => ({
      request: r._id,
      kind: r.kind,
      id: r.subject,
      ...(r.change?.new_id ? { new_id: r.change.new_id } : {}),
      status: standing(r),
      ...(r.note ? { note: r.note } : {}),
      created_at: r.recordedAt ?? r._creationTime,
      ...(r.decidedAt ? { decided_at: r.decidedAt } : {}),
      url: requestUrl(r._id),
    }));
}

// ---- the switch ------------------------------------------------------------------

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

/**
 * One change request, for its page: who asked and through which agent, each
 * changed field (old and new), the body before and after, whether it can
 * be applied, and what the viewer may do.
 */
export const view = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const ws = await requireWorkspace(ctx);
    const me = await authUserId(ctx);
    const pid = ctx.db.normalizeId("proposals", id);
    const p = pid ? await ctx.db.get(pid) : null;
    if (!p || p.workspaceId !== ws._id || !model.isChangeKind(p.kind)) return null;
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
    const role = me ? await roleIn(ctx, ws, me) : null;
    const conflict = open ? await conflictFor(ctx, ws, p) : null;
    const asker = p.userId ? await model.userById(ctx, p.userId) : null;
    const decider = p.decidedBy ? await model.userById(ctx, p.decidedBy) : null;
    return {
      id: p._id,
      kind: p.kind as model.ChangeKind,
      subject: p.subject,
      title: (typeof c.title === "string" && c.title) || existing?.title || p.subject,
      exists: existing !== null,
      status: standing(p),
      reason: p.reason,
      // An imported request names people no member here is by their recorded text.
      person: asker?.email ?? p.person ?? null,
      agent: p.client ?? null,
      at: p.recordedAt ?? p._creationTime,
      decidedAt: p.decidedAt ?? null,
      decidedBy: decider?.email ?? p.decider ?? null,
      importedAt: p.importedAt ?? null,
      note: p.note ?? null,
      fields,
      body:
        newBody === null
          ? null
          : { before: open || p.kind === "delete" ? oldBody : null, after: newBody },
      conflict: conflict ? CONFLICT[conflict] : null,
      canDecide: open && role === "admin",
      canWithdraw: open && !!me && p.userId === me && role !== "admin",
      approvals: ws.approvals === true,
    };
  },
});

// ---- the notice ----------------------------------------------------------------

/**
 * A request arrived and none was waiting: email the library's Admins, at
 * most once a day (`approvalNoticeAt`).
 */
async function noticeOnce(ctx: MutationCtx, ws: Doc<"workspaces">, request: Id<"proposals">) {
  const now = Date.now();
  if (ws.approvalNoticeAt !== undefined && now - ws.approvalNoticeAt < DAY) return;
  await ctx.db.patch(ws._id, { approvalNoticeAt: now });
  await ctx.scheduler.runAfter(0, internal.changes.noticeAdmins, {
    workspaceId: ws._id,
    request,
  });
}

/** Who gets the notice (Admins whose report email isn't off), and what it says. */
export const noticeData = internalQuery({
  args: { workspaceId: v.id("workspaces"), request: v.id("proposals") },
  handler: async (ctx, { workspaceId, request }) => {
    const ws = await ctx.db.get(workspaceId);
    const p = await ctx.db.get(request);
    if (!ws || !p || p.status !== "open") return null;
    const members = await ctx.db
      .query("members")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
      .collect();
    const recipients: { memberId: Id<"members">; email: string }[] = [];
    for (const m of members) {
      if (m.role !== "admin" || m.reportEmail === false || pausedIn(ws, m.userId)) continue;
      const user = await model.userById(ctx, m.userId);
      if (user?.email) recipients.push({ memberId: m._id, email: user.email });
    }
    const asker = p.userId ? await model.userById(ctx, p.userId) : null;
    return {
      library: ws.name,
      recipients,
      who: asker?.email ?? "Someone",
      agent: p.client ?? null,
      kind: p.kind,
      title: p.change?.title || p.subject,
      url: requestUrl(p._id),
    };
  },
});

/** The notice as an email. Pure. */
export function renderNotice(d: {
  library: string;
  who: string;
  agent: string | null;
  kind: string;
  title: string;
  url: string;
  unsubscribeUrl: string;
}) {
  const verb = d.kind === "add" ? "add" : d.kind === "delete" ? "delete" : "change";
  const text = [
    `${d.who} asked to ${verb} "${d.title}" in ${d.library}${d.agent ? `, through ${d.agent}` : ""}.`,
    "",
    `It isn't searchable until an admin approves it. Approve or reject it: ${d.url}`,
    "",
    "librocat sends this at most once a day, when a change request arrives and none was " +
      `waiting. Stop these emails: ${d.unsubscribeUrl}`,
  ].join("\n");
  return { subject: `A change is waiting for your approval in ${d.library}`, text };
}

/** Email the Admins that a change request waits. */
export const noticeAdmins = internalAction({
  args: { workspaceId: v.id("workspaces"), request: v.id("proposals") },
  handler: async (ctx, args): Promise<{ sent: number }> => {
    const d = await ctx.runQuery(internal.changes.noticeData, args);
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
        console.warn(JSON.stringify({ approvalNotice: { workspaceId: args.workspaceId, error } }));
      }
    }
    return { sent };
  },
});
