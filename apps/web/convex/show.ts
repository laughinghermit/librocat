/**
 * Show in the dashboard: an agent, over MCP (`show`, convex/mcp.ts), makes
 * its person's open dashboard go to a place: a concept, a folder, a kept
 * file, a Needs you group, a History day, or a word search.
 *
 * The call returns the place's address (`url`), always, for the agent to
 * give the person; and leaves a pointer, one row per person per library
 * (`shown`), overwritten by the next call, deleted after SHOW_MS (search
 * words that look like a key or token are never kept). Nothing polls for
 * it: the dashboard reads it with what it already loads (workspaces.me, read
 * on every page; and `pendingNow` when the tab comes back to the front,
 * shown-pickup.tsx), goes there, and clears it (`consumeShown`). An agent only reaches its own
 * person's dashboard: the row is the token's user's, in a library they
 * belong to (mcp.ts requireMember).
 */

import { ConvexError, v } from "convex/values";
import { type Location, locationUrl, NEED_SLUGS, type NeedSlug } from "../src/lib/location-url";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { folderOf } from "./folders";
import { authUserId } from "./identity";
import * as model from "./model";
import { workspaceFor } from "./workspaces";

/** How long a pointer waits for the dashboard to pick it up. */
export const SHOW_MS = 10 * 60_000;

/** This deployment's site, as every email and link names it. */
export const siteUrl = () => (process.env.SITE_URL ?? "https://librocat.com").replace(/\/$/, "");

/** A place's absolute address on this deployment's site. */
export const dashboardUrl = (to: Location) => locationUrl(siteUrl(), to);

/** What `show` takes: one of these. */
export type ShowArgs = {
  id?: string;
  dir?: string;
  source?: string;
  needs?: string;
  history?: string;
  query?: string;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The one place `show` names, before anything is looked up: exactly one
 * argument, each checked for shape. A source's kind is filled in later
 * (`locationFor`). Throws a message the agent can act on. Pure.
 */
export function placeOf(args: ShowArgs): Location {
  const given = (Object.keys(args) as (keyof ShowArgs)[]).filter((k) => args[k] !== undefined);
  if (given.length !== 1) {
    throw new ConvexError(
      "show takes one of `id`, `dir`, `source`, `needs`, `history`, or `query`",
    );
  }
  const key = given[0] as keyof ShowArgs;
  const value = (args[key] ?? "").trim();
  switch (key) {
    case "id":
      if (!value) throw new ConvexError("show: `id` is empty");
      return { root: "concepts", file: value };
    case "dir": {
      const folder = value.replace(/^\/+|\/+$/g, "");
      if (folder.length > 500 || folder.includes("//")) throw new ConvexError("show: not a folder");
      return folder ? { root: "concepts", folder } : { root: "concepts" };
    }
    case "source":
      if (!value) throw new ConvexError("show: `source` is empty");
      return { root: "files", file: value };
    case "needs": {
      if (!value || value === "all") return { root: "needs" };
      if (!(NEED_SLUGS as readonly string[]).includes(value)) {
        throw new ConvexError(`show: \`needs\` is one of ${NEED_SLUGS.join(", ")}, or all`);
      }
      return { root: "needs", group: value as NeedSlug };
    }
    case "history":
      if (!value) return { root: "history" };
      if (!DAY.test(value)) throw new ConvexError("show: `history` is a day, YYYY-MM-DD");
      return { root: "history", day: value };
    case "query":
      if (!value) throw new ConvexError("show: `query` is empty");
      return { root: "search", q: value.slice(0, 300) };
  }
}

/**
 * The place, checked against the library: the concept, the folder, the kept
 * file is there (a file's address carries its kind). Throws when it isn't.
 */
export async function locationFor(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  args: ShowArgs,
): Promise<Location> {
  const to = placeOf(args);
  if (to.root === "concepts" && to.file) {
    if (!(await model.getByCid(ctx, ws._id, to.file))) {
      throw await model.notFound(ctx, ws._id, to.file);
    }
  } else if (to.root === "concepts" && to.folder && ws.foldersBuilt) {
    if (!(await folderOf(ctx, ws._id, to.folder))) {
      throw new ConvexError(`no folder ${to.folder}: \`list\` with format "shelves" names them`);
    }
  } else if (to.root === "files" && to.file) {
    const src = await model.sourceByRef(ctx, ws._id, to.file);
    if (!src) throw new ConvexError(`no kept source ${to.file}: \`get_source\` lists them`);
    return { root: "files", kind: src.kind, file: src.sid };
  }
  return to;
}

/** Leave the pointer for this person's dashboard in this library, replacing theirs. */
export async function leavePointer(
  ctx: MutationCtx,
  userId: string,
  workspaceId: Id<"workspaces">,
  location: Location,
  by?: string,
  now = Date.now(),
) {
  const row = { location, at: now, ...(by ? { by } : {}) };
  const had = await ctx.db
    .query("shown")
    .withIndex("by_user_workspace", (q) => q.eq("userId", userId).eq("workspaceId", workspaceId))
    .unique();
  let id: Id<"shown">;
  if (had) {
    id = had._id;
    await ctx.db.replace(id, { userId, workspaceId, ...row });
  } else id = await ctx.db.insert("shown", { userId, workspaceId, ...row });
  // Kept SHOW_MS at most: gone then, unless a newer one replaced it.
  await ctx.scheduler.runAfter(SHOW_MS, internal.show.expire, { id, at: now });
}

/** A pointer SHOW_MS old, unless a newer one replaced it: deleted. */
export const expire = internalMutation({
  args: { id: v.id("shown"), at: v.number() },
  returns: v.null(),
  handler: async (ctx, { id, at }) => {
    const row = await ctx.db.get(id);
    if (row && row.at === at) await ctx.db.delete(id);
    return null;
  },
});

/** Whether a pointer left at `at` still waits at `now`. Pure. */
export const pending = (at: number, now = Date.now()) => now - at < SHOW_MS && at <= now + 60_000;

/**
 * The pointer waiting for this person in this library, for the dashboard
 * (workspaces.me): where to go, which agent asked, and when; null when none
 * waits. One indexed read.
 */
export async function pendingShown(
  ctx: QueryCtx,
  userId: string,
  workspaceId: Id<"workspaces">,
  now = Date.now(),
) {
  const row = await ctx.db
    .query("shown")
    .withIndex("by_user_workspace", (q) => q.eq("userId", userId).eq("workspaceId", workspaceId))
    .unique();
  if (!row || !pending(row.at, now)) return null;
  return { location: row.location as Location, by: row.by ?? null, at: row.at };
}

/**
 * The pointer waiting for the signed-in person in the open library, as
 * `workspaces.me` carries it: the dashboard asks when its tab comes back to
 * the front (not on a timer). One indexed read; null when none waits, or
 * signed out.
 */
export const pendingNow = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    if (!userId) return null;
    const ws = await workspaceFor(ctx);
    return ws ? await pendingShown(ctx, userId, ws._id) : null;
  },
});

/**
 * The dashboard went where the pointer said (or the person dismissed it):
 * clear it. `at` is the pointer's own, so a newer one an agent left since
 * stays. Changes nothing in the library, so a Reader may.
 */
export const consumeShown = mutation({
  args: { at: v.number() },
  returns: v.null(),
  handler: async (ctx, { at }) => {
    const userId = await authUserId(ctx);
    if (!userId) return null;
    const rows = await ctx.db
      .query("shown")
      .withIndex("by_user_workspace", (q) => q.eq("userId", userId))
      .take(50);
    // This person's pointers: the one read, and any already expired.
    for (const r of rows) if (r.at === at || !pending(r.at)) await ctx.db.delete(r._id);
    return null;
  },
});
