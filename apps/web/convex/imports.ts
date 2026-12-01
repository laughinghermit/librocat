/**
 * Import, beside Export (Settings › Library): a zip that Export made, or any
 * OKF folder zipped. The browser reads it and uploads its text in pieces
 * straight to storage (no site request carries them, so Vercel's request
 * limit doesn't apply), and importZip.ts reads each piece; its files are
 * attached one by one, as the dashboard attaches a file. These write what it holds through the same
 * functions an agent's `ingest`, `thesaurus`, and `add_source` use, one
 * counted write each, so the plan's limits and the secret check hold.
 */

import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, internalQuery, mutation } from "./_generated/server";
import { IMPORT_ADMINS } from "./changes";
import { surfaced } from "./errors";
import { personId } from "./identity";
import { limitCalls } from "./limits";
import { currentWorkspaceForUserId, requireWriter, roleIn } from "./membership";
import { metered } from "./metered";
import * as model from "./model";
import { insertRequest, restoreConceptHistory, restoredHistory, restoredRequest } from "./portable";
import * as sources from "./sources";
import { requireWritableWorkspace } from "./workspaces";

/** The largest piece of an import: the browser sends a zip in pieces of 40 MB of text at most. */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

/** An upload URL for the zip, counted as one write. */
export const uploadUrl = mutation({
  args: { size: v.number() },
  handler: async (ctx, { size }) => {
    const ws = await requireWritableWorkspace(ctx);
    // While the library approves changes (convex/changes.ts), only its
    // Admins import, in person.
    if (ws.approvals) {
      const userId = await personId(ctx);
      if (!userId || (await roleIn(ctx, ws, userId)) !== "admin") {
        throw new ConvexError(IMPORT_ADMINS);
      }
    }
    if (size > MAX_IMPORT_BYTES) {
      throw new ConvexError(
        "this piece of the import is over 50 MB: import from the dashboard, which sends a zip in pieces",
      );
    }
    await limitCalls(ctx, ws, { writes: 1 });
    return { url: await ctx.storage.generateUploadUrl() };
  },
});

/** The library an import writes to: the one the person has open. */
export const target = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => (await currentWorkspaceForUserId(ctx, userId))?._id ?? null,
});

/**
 * The library again, for each write: still the one the person has open, so
 * switching libraries in another tab stops an import instead of splitting it.
 */
async function sameLibrary(ctx: MutationCtx, workspaceId: Id<"workspaces">, userId: string) {
  const ws = await currentWorkspaceForUserId(ctx, userId);
  if (!ws || ws._id !== workspaceId) {
    throw new ConvexError("the library changed during the import: open it and import again");
  }
  await requireWriter(ctx, ws, userId);
  if (ws.approvals && (await roleIn(ctx, ws, userId)) !== "admin") {
    throw new ConvexError(IMPORT_ADMINS);
  }
  return ws;
}

const writer = (userId: string) => ({ by: "human", userId });

/**
 * One concept, as `ingest` writes it. With `history` (the export's
 * history.jsonl, convex/portable.ts), a concept the import creates gets its
 * recorded revisions and change requests back; one already here keeps its
 * own, and the import adds one revision, as without.
 */
export const writeConcept = internalMutation({
  args: {
    history: v.optional(restoredHistory),
    workspaceId: v.id("workspaces"),
    userId: v.string(),
    concept: v.object({
      id: v.string(),
      type: v.string(),
      title: v.optional(v.string()),
      description: v.optional(v.string()),
      body: v.optional(v.string()),
      tags: v.optional(v.array(v.string())),
      status: v.optional(v.string()),
      stale_after: v.optional(v.string()),
      sources: v.optional(v.array(v.string())),
    }),
  },
  handler: async (ctx, { workspaceId, userId, concept, history }) => {
    const ws = await sameLibrary(ctx, workspaceId, userId);
    return await metered(
      ctx,
      ws,
      (c) =>
        surfaced(async () => {
          const before = history ? await model.getByCid(c, ws._id, concept.id) : null;
          const written = await model.ingest(c, ws, concept, writer(userId));
          const row = history && !before ? await model.getByCid(c, ws._id, written.id) : null;
          if (!history || !row) return { revisions: 0, requests: 0, restored: false };
          return await restoreConceptHistory(c, ws, row, history, userId);
        }),
      { writes: 1 },
    );
  },
});

/**
 * Change requests from the history that travel apart from any concept in
 * the zip (decided ones about concepts since gone, open adds of new ids):
 * each as it stood, unless the library has a concept by its id already.
 * One counted write for all.
 */
export const writeRequests = internalMutation({
  args: { workspaceId: v.id("workspaces"), userId: v.string(), requests: v.array(restoredRequest) },
  handler: async (ctx, { workspaceId, userId, requests }) => {
    const ws = await sameLibrary(ctx, workspaceId, userId);
    return await metered(
      ctx,
      ws,
      async (c) => {
        const marks = { importedAt: Date.now(), importedBy: userId };
        let n = 0;
        for (const r of requests) {
          if (await model.getByCid(c, ws._id, r.subject)) continue;
          await insertRequest(c, ws._id, r, marks);
          n += 1;
        }
        return n;
      },
      { writes: 1 },
    );
  },
});

/**
 * The exported library approved changes: so does this one, when the import
 * starts it (no concepts yet) and an Admin imports. Never turns it off.
 * True when it turned it on.
 */
export const approvalsFromHistory = internalMutation({
  args: { workspaceId: v.id("workspaces"), userId: v.string() },
  handler: async (ctx, { workspaceId, userId }) => {
    const ws = await sameLibrary(ctx, workspaceId, userId);
    if (ws.approvals || ws.conceptCount > 0) return false;
    if ((await roleIn(ctx, ws, userId)) !== "admin") return false;
    await ctx.db.patch(ws._id, { approvals: true });
    return true;
  },
});

/** The most people one piece's history looks up. */
const MAX_PEOPLE = 500;

/**
 * Which of these emails (lowercased) belong to members of the library: each
 * one's user id. An email no member has stays out, so the history keeps
 * that person as text.
 */
export const membersByEmail = internalQuery({
  args: { workspaceId: v.id("workspaces"), emails: v.array(v.string()) },
  handler: async (ctx, { workspaceId, emails }) => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return {};
    const out: Record<string, string> = {};
    for (const email of emails.slice(0, MAX_PEOPLE)) {
      const user = (await ctx.runQuery(components.betterAuth.adapter.findOne, {
        model: "user",
        where: [{ field: "email", value: email }],
      })) as { _id: string } | null;
      if (user && (await roleIn(ctx, ws, user._id))) out[email] = user._id;
    }
    return out;
  },
});

const term = v.object({
  broader: v.optional(v.array(v.string())),
  narrower: v.optional(v.array(v.string())),
  related: v.optional(v.array(v.string())),
  use_for: v.optional(v.array(v.string())),
  scope_note: v.optional(v.string()),
});

/** The thesaurus's terms, as `thesaurus` sets them: one write for all. */
export const writeTerms = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    userId: v.string(),
    terms: v.array(v.object({ tag: v.string(), term })),
  },
  handler: async (ctx, { workspaceId, userId, terms }) => {
    const ws = await sameLibrary(ctx, workspaceId, userId);
    await metered(
      ctx,
      ws,
      (c) =>
        surfaced(async () => {
          for (const t of terms) await model.setTerm(c, ws, t.tag, t.term, writer(userId));
        }),
      { writes: 1 },
    );
    return null;
  },
});

/** One kept source's text, as `add_source` keeps it. */
export const writeSource = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    userId: v.string(),
    source: v.object({
      id: v.optional(v.string()),
      title: v.string(),
      text: v.string(),
      location: v.optional(v.string()),
      kind: v.optional(v.string()),
    }),
  },
  handler: async (ctx, { workspaceId, userId, source }) => {
    const ws = await sameLibrary(ctx, workspaceId, userId);
    await metered(
      ctx,
      ws,
      (c) => surfaced(() => sources.addSource(c, ws, source, writer(userId))),
      { writes: 1 },
    );
    return null;
  },
});
