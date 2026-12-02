/**
 * "Request a change": a person's note for agents (docs/cloud.md, "Waiting
 * for your agent"). On a concept's or a folder's page, an Editor or Admin
 * writes one sentence about what should change (`ask`). It waits under
 * Needs you's Waiting for your agent, counted with the rest of what waits
 * for an agent (dashboard.ts agentWork, so MCP `status`'s
 * `libro.for_agents` too), and `review_shelf` hands it over as `notes`.
 * The agent writes the change with the ordinary write tools, passing
 * `for_note`: the note is then done, linked to the change request it
 * became (or the concept written, when nothing is held for approval). Its
 * asker or an Admin may take it back (`dismiss`).
 *
 * A library holds at most NOTES_OPEN open notes, so every read of them is
 * one bounded indexed read.
 */

import { findSecret } from "@librocat/core/format";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx, mutation, type QueryCtx } from "./_generated/server";
import { surfaced } from "./errors";
import { ancestorsOf, dirOf, folderName, folderOf } from "./folders";
import { LIBRARY_PAUSED, READ_ONLY, type Role, roleIn } from "./membership";
import { metered } from "./metered";
import * as model from "./model";
import { nameOf, peopleOf } from "./people";
import { authUserId, requireWorkspace } from "./workspaces";

/** The longest note, in characters: one sentence, maybe two. */
export const NOTE_MAX = 500;
/** The most open notes a library holds: past it, agents work the ones waiting first. */
export const NOTES_OPEN = 50;
/** The newest done notes read to link a change request to the note it answers. */
export const NOTES_DONE_SCAN = 50;

/** What a person is told when a note is refused. */
export const NOTE_EMPTY = "Say what should change.";
export const NOTE_TOO_LONG = `Keep it to ${NOTE_MAX} characters: one sentence is enough.`;
export const NOTE_SECRET =
  "This looks like a key or a password: librocat never stores secrets. Say where it is kept instead.";
export const NOTE_FULL =
  `${NOTES_OPEN} notes are waiting for agents already: ` +
  "let one be worked, or dismiss one, before leaving another.";
export const NOTE_ON_DASHBOARD =
  "A note for agents is left on the dashboard by a person: an agent writes the change itself.";

/** A note's words, trimmed, with its spaces folded; throws why it can't be kept. Pure. */
export function noteText(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) throw new ConvexError(NOTE_EMPTY);
  if (t.length > NOTE_MAX) throw new ConvexError(NOTE_TOO_LONG);
  if (findSecret(t)) throw new ConvexError(NOTE_SECRET);
  return t;
}

/** What a note is on: a concept id, or a folder path; exactly one. Pure. */
export function noteTarget(args: { id?: string; dir?: string }): { cid: string } | { dir: string } {
  const id = args.id?.trim();
  const dir = args.dir?.trim().replace(/^\/+|\/+$/g, "");
  if (id && args.dir === undefined) {
    if (id.length > 500) throw new ConvexError("not a concept");
    return { cid: id };
  }
  if (dir && args.id === undefined) {
    if (dir.length > 500 || dir.includes("//")) throw new ConvexError("not a folder");
    return { dir };
  }
  throw new ConvexError("a note is on one concept or one folder");
}

/** Why this role may not leave a note, or null when it may: Editors and Admins (the owner is one). Pure. */
export const askRefusal = (role: Role | null): string | null =>
  role === "admin" || role === "editor" ? null : READ_ONLY;

/** Whether this person may dismiss a note: its asker, or an Admin. Pure. */
export const mayDismiss = (note: { userId?: string }, me: string, role: Role | null) =>
  role === "admin" || (note.userId === me && role !== null);

/** A library's open notes, oldest first: at most NOTES_OPEN. */
export async function openNotes(ctx: QueryCtx, ws: Id<"workspaces">) {
  return await ctx.db
    .query("changeNotes")
    .withIndex("by_workspace_status", (q) => q.eq("workspaceId", ws).eq("status", "open"))
    .take(NOTES_OPEN);
}

/**
 * The tree's marks with the notes' targets added (explorer.ts tree): each
 * note's concept, and one more beneath every folder above it (a folder's
 * note counts in that folder and those above). Pure.
 */
export function withNoteMarks(
  marks: { concepts: string[]; folders: [string, number][] },
  notes: { cid?: string; dir?: string }[],
) {
  const concepts = new Set(marks.concepts);
  const folders = new Map(marks.folders);
  for (const n of notes) {
    if (n.cid) concepts.add(n.cid);
    const path = n.cid !== undefined ? dirOf(n.cid) : (n.dir ?? "");
    for (const p of ancestorsOf(path)) folders.set(p, (folders.get(p) ?? 0) + 1);
  }
  return { concepts: [...concepts], folders: [...folders.entries()] };
}

/** Notes as the dashboard and agents read them: who asked (by name), and their target's title. */
export async function notesOut(ctx: QueryCtx, ws: Id<"workspaces">, notes: Doc<"changeNotes">[]) {
  const people = await peopleOf(
    ctx,
    notes.map((n) => n.userId).filter((u): u is string => !!u),
  );
  const titles = await model.titlesOf(
    ctx,
    ws,
    notes.flatMap((n) => (n.cid ? [n.cid] : [])),
  );
  return notes.map((n) => ({
    id: n._id as string,
    text: n.text,
    by: nameOf(n.userId ? people.get(n.userId) : undefined),
    at: n._creationTime,
    target: n.cid
      ? { id: n.cid, title: titles[n.cid] ?? n.cid }
      : { dir: n.dir ?? "", title: folderName(n.dir ?? "") || "Concepts" },
    ...(n.request ? { request: n.request } : {}),
  }));
}

/** The notes as an agent gets them (`review_shelf`'s `notes`, `status`'s `libro.notes`). Pure. */
export function notesForAgent(notes: Awaited<ReturnType<typeof notesOut>>) {
  return notes.map((n) => ({
    id: n.id,
    kind: "note" as const,
    text: n.text,
    asked_by: n.by,
    asked_at: n.at,
    ...(n.target.id !== undefined ? { concept: n.target.id } : { dir: n.target.dir }),
    title: n.target.title,
    route: "agent" as const,
  }));
}

/**
 * The notes recently answered by a change request, by the request's id
 * (changes.ts `request_id`), so Approve changes shows the note a request
 * answers: the newest NOTES_DONE_SCAN done notes.
 */
export async function notesByRequest(ctx: QueryCtx, ws: Id<"workspaces">) {
  const done = await ctx.db
    .query("changeNotes")
    .withIndex("by_workspace_status", (q) => q.eq("workspaceId", ws).eq("status", "done"))
    .order("desc")
    .take(NOTES_DONE_SCAN);
  const linked = done.filter((n) => n.request !== undefined);
  const out = new Map<string, Awaited<ReturnType<typeof notesOut>>[number]>();
  for (const n of await notesOut(ctx, ws, linked)) if (n.request) out.set(n.request, n);
  return out;
}

/** Whether the concept or folder is in the library. */
async function targetExists(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  t: { cid: string } | { dir: string },
): Promise<boolean> {
  if ("cid" in t) return (await model.getByCid(ctx, ws._id, t.cid)) !== null;
  if (ws.foldersBuilt) return (await folderOf(ctx, ws._id, t.dir)) !== null;
  const first = await ctx.db
    .query("concepts")
    .withIndex("by_workspace_cid", (q) =>
      q.eq("workspaceId", ws._id).gt("cid", `${t.dir}/`).lt("cid", `${t.dir}/￿`),
    )
    .first();
  return first !== null;
}

/**
 * Leave a note for agents on a concept (`id`) or a folder (`dir`): what
 * should change, in the person's words. An Editor's or an Admin's, on the
 * dashboard (an agent's token is refused); counted as a write. Returns the
 * note's id.
 */
export const ask = mutation({
  args: { id: v.optional(v.string()), dir: v.optional(v.string()), text: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    if (typeof (await ctx.auth.getUserIdentity())?.azp === "string") {
      throw new ConvexError(NOTE_ON_DASHBOARD);
    }
    const ws = await requireWorkspace(ctx);
    const me = await authUserId(ctx);
    if (!me) throw new ConvexError("not signed in");
    if (ws.pausedAt !== undefined) throw new ConvexError(LIBRARY_PAUSED);
    const refusal = askRefusal(await roleIn(ctx, ws, me));
    if (refusal) throw new ConvexError(refusal);
    const text = noteText(args.text);
    const target = noteTarget(args);
    return await metered(
      ctx,
      ws,
      (c) =>
        surfaced(async () => {
          if (!(await targetExists(c, ws, target))) {
            throw new ConvexError(
              "cid" in target ? `no concept ${target.cid}` : `no folder ${target.dir}`,
            );
          }
          if ((await openNotes(c, ws._id)).length >= NOTES_OPEN) throw new ConvexError(NOTE_FULL);
          const id = await c.db.insert("changeNotes", {
            workspaceId: ws._id,
            text,
            userId: me,
            ...target,
            status: "open",
          });
          return id as string;
        }),
      { burst: true, writes: 1 },
    );
  },
});

/** Take back a note still waiting for an agent: its asker's, or an Admin's. */
export const dismiss = mutation({
  args: { id: v.string() },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const ws = await requireWorkspace(ctx);
    const me = await authUserId(ctx);
    if (!me) throw new ConvexError("not signed in");
    const nid = ctx.db.normalizeId("changeNotes", id);
    const note = nid ? await ctx.db.get(nid) : null;
    if (!note || note.workspaceId !== ws._id) throw new ConvexError("no such note");
    if (!mayDismiss(note, me, await roleIn(ctx, ws, me))) {
      throw new ConvexError("only whoever left a note, or an Admin, can dismiss it");
    }
    if (note.status !== "open") return null;
    await ctx.db.patch(note._id, { status: "dismissed", closedBy: me, doneAt: Date.now() });
    return null;
  },
});

/** The open note `id` names in this library, for a write that answers it; throws when there's none. */
export async function noteToAnswer(ctx: QueryCtx, ws: Doc<"workspaces">, id: string) {
  const nid = ctx.db.normalizeId("changeNotes", id);
  const note = nid ? await ctx.db.get(nid) : null;
  if (!note || note.workspaceId !== ws._id) {
    throw new ConvexError(`no note ${id}: see review_shelf's notes`);
  }
  return note;
}

/**
 * Close a note with the write that answers it: done, linked to its change
 * request (`request_id`, when the write was held) or the concept written.
 * A note already closed stays as it is (a batch passes it on each item).
 */
export async function answerNote(
  ctx: MutationCtx,
  note: Doc<"changeNotes">,
  result: unknown,
  writer: model.Writer,
): Promise<{ for_note: string; note_closed: boolean }> {
  if (note.status !== "open") return { for_note: note._id, note_closed: false };
  const r = (result ?? {}) as { request_id?: unknown; id?: unknown };
  const request = typeof r.request_id === "string" ? r.request_id : undefined;
  const concept = typeof r.id === "string" ? r.id : undefined;
  const client = typeof writer === "string" ? undefined : writer.client;
  await ctx.db.patch(note._id, {
    status: "done",
    ...(request ? { request } : concept ? { concept } : {}),
    ...(client ? { doneClient: client } : {}),
    doneAt: Date.now(),
  });
  return { for_note: note._id, note_closed: true };
}

/** How long a closed note (answered or dismissed) is kept. */
export const CLOSED_DAYS = 90;

/** Whether a note closed at `doneAt` is past its keeping. Pure. */
export const pastKeeping = (doneAt: number | undefined, now = Date.now()) =>
  doneAt !== undefined && doneAt < now - CLOSED_DAYS * 86_400_000;

/**
 * Delete the notes closed more than CLOSED_DAYS ago, oldest first, in
 * batches (crons.ts, daily). An open note has no `doneAt` and stays.
 */
export const prune = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - CLOSED_DAYS * 86_400_000;
    const old = await ctx.db
      .query("changeNotes")
      .withIndex("by_done", (q) => q.gt("doneAt", 0).lt("doneAt", cutoff))
      .take(200);
    for (const n of old) await ctx.db.delete(n._id);
    if (old.length === 200) await ctx.scheduler.runAfter(0, internal.notes.prune, {});
    return { notes: old.length };
  },
});

/**
 * A person's account is going (account.ts removeIdentity): the notes they
 * left in libraries that stay keep their sentence and lose who asked.
 */
export async function forgetAsker(ctx: MutationCtx, userId: string) {
  const theirs = await ctx.db
    .query("changeNotes")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .take(1_000);
  for (const n of theirs) {
    await ctx.db.patch(n._id, {
      userId: undefined,
      ...(n.closedBy === userId ? { closedBy: undefined } : {}),
    });
  }
}
