/**
 * A person's own picture (Settings › Account): one each, a square WebP or
 * JPEG the browser already cropped and scaled to 256×256, of 100 KB at most,
 * in Convex file storage. It counts against no library: it's the person's,
 * not a library's. Replacing or removing it deletes the old file, and it
 * goes with the account (account.ts removeIdentity).
 *
 * Our own table, not Better Auth's `user.image`: the person can set that
 * field to any string from the browser (authClient.updateUser), so it can't
 * be trusted to name a file of ours, and it would put a link to anywhere in
 * front of teammates.
 *
 * Served by the site, never by a storage URL: GET /api/picture/<userId>
 * (src/app/api/picture/[userId]/route.ts) asks `picture` here with the
 * viewer's session, and only the person themself and the people who share
 * a library with them get the bytes. The dashboard learns the address with
 * what it already reads (workspaces.me, team.overview): `?v=` changes with
 * each new picture, so a browser keeps one it showed.
 */

import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  internalQuery,
  type MutationCtx,
  mutation,
  type QueryCtx,
} from "./_generated/server";
import { authUserId, personId } from "./identity";
import { waitFor } from "./limits";

/** The most a stored picture may weigh: the browser's 256×256 is ~20–40 KB. */
export const PICTURE_MAX_BYTES = 100 * 1024;
/** The longest side a stored picture may have, in pixels: what the browser scales it to. */
export const PICTURE_SIDE = 256;
/** What a stored picture may be: what the browser encodes it as. */
export const PICTURE_TYPES = ["image/webp", "image/jpeg"] as const;
/** Changes (uploads and removals together) a person makes in a minute. */
export const PICTURE_CHANGES_PER_MINUTE = 5;

const limiter = new RateLimiter(components.rateLimiter, {
  pictureChanges: { kind: "token bucket", rate: PICTURE_CHANGES_PER_MINUTE, period: MINUTE },
});

const ascii = (b: Uint8Array, from: number, to: number) =>
  String.fromCharCode(...b.subarray(from, to));

/** Why a picture can't be stored, from its type, its size and its first bytes; null when it can. Pure. */
export function pictureProblem(bytes: ArrayBuffer, contentType: string): string | null {
  if (!(PICTURE_TYPES as readonly string[]).includes(contentType)) {
    return "Your picture must be a WebP or JPEG image.";
  }
  if (bytes.byteLength === 0) return "That picture is empty.";
  if (bytes.byteLength > PICTURE_MAX_BYTES) return "Your picture must be 100 KB or less.";
  const b = new Uint8Array(bytes);
  const real =
    contentType === "image/jpeg"
      ? b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
      : ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP";
  if (!real) return "That file isn't the picture it says it is.";
  const size = pictureSize(b, contentType);
  if (!size) return "That picture can't be read. Try another.";
  if (size.width > PICTURE_SIDE || size.height > PICTURE_SIDE) {
    return `Your picture must be ${PICTURE_SIDE} by ${PICTURE_SIDE} pixels or smaller.`;
  }
  return null;
}

/**
 * A picture's width and height, from its own header (a JPEG's frame marker,
 * a WebP's first chunk); null when it has none to read. Pure.
 */
export function pictureSize(
  b: Uint8Array,
  contentType: string,
): { width: number; height: number } | null {
  if (contentType === "image/jpeg") {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) {
        i += 1;
        continue;
      }
      // Markers that stand alone carry no length.
      if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) {
        i += 2;
        continue;
      }
      const frame = m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;
      if (frame) return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
      if (m === 0xda || m === 0xd9) return null;
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
    return null;
  }
  if (b.length < 30) return null;
  const chunk = ascii(b, 12, 16);
  if (chunk === "VP8 ") {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return { width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
  }
  if (chunk === "VP8L") {
    if (b[20] !== 0x2f) return null;
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | ((b[24] << 24) >>> 0);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8X") {
    return {
      width: (b[24] | (b[25] << 8) | (b[26] << 16)) + 1,
      height: (b[27] | (b[28] << 8) | (b[29] << 16)) + 1,
    };
  }
  return null;
}

/** A stored file's own size and type, as storage recorded them: why it can't be a picture, or null. Pure. */
export function storedProblem(meta: { size: number; contentType?: string } | null): string | null {
  if (!meta) return "That picture is gone. Try again.";
  if (!(PICTURE_TYPES as readonly string[]).includes(meta.contentType ?? "")) {
    return "Your picture must be a WebP or JPEG image.";
  }
  if (meta.size <= 0 || meta.size > PICTURE_MAX_BYTES)
    return "Your picture must be 100 KB or less.";
  return null;
}

async function rowOf(ctx: QueryCtx, userId: string): Promise<Doc<"avatars"> | null> {
  return await ctx.db
    .query("avatars")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
}

/** Where the dashboard shows a person's picture, or null without one. */
export async function pictureOf(ctx: QueryCtx, userId: string): Promise<string | null> {
  const row = await rowOf(ctx, userId);
  return row ? `/api/picture/${encodeURIComponent(userId)}?v=${row.updatedAt}` : null;
}

/** Whether `viewer` may see `userId`'s picture: their own, or someone they share a library with. */
export async function maySee(ctx: QueryCtx, viewer: string, userId: string): Promise<boolean> {
  if (viewer === userId) return true;
  const theirs = await ctx.db
    .query("members")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .take(500);
  if (theirs.length === 0) return false;
  const mine = await ctx.db
    .query("members")
    .withIndex("by_user", (q) => q.eq("userId", viewer))
    .take(500);
  const shared = new Set(mine.map((m) => m.workspaceId));
  return theirs.some((m) => shared.has(m.workspaceId));
}

/** Count one change against the person's minute; past it, say when they can again. */
async function limitChanges(ctx: Parameters<typeof limiter.limit>[0], userId: string) {
  const { ok, retryAfter } = await limiter.limit(ctx, "pictureChanges", { key: userId });
  if (!ok) {
    throw new ConvexError(
      `You've changed your picture ${PICTURE_CHANGES_PER_MINUTE} times in a minute: try again in ${waitFor(retryAfter)}.`,
    );
  }
}

/** Make a stored file the person's picture, deleting the one it replaces. */
export async function savePicture(
  ctx: MutationCtx,
  userId: string,
  storageId: Id<"_storage">,
): Promise<void> {
  const problem = storedProblem(await ctx.db.system.get(storageId));
  if (problem) throw new ConvexError(problem);
  const row = await rowOf(ctx, userId);
  // Each new picture a new stamp, so a browser never shows the one before.
  const updatedAt = Math.max(Date.now(), (row?.updatedAt ?? 0) + 1);
  if (!row) {
    await ctx.db.insert("avatars", { userId, storageId, updatedAt });
    return;
  }
  if (row.storageId !== storageId && (await ctx.db.system.get(row.storageId))) {
    await ctx.storage.delete(row.storageId);
  }
  await ctx.db.patch(row._id, { storageId, updatedAt });
}

/** Delete the person's picture, its file and its row; nothing when they have none. */
export async function removePicture(ctx: MutationCtx, userId: string): Promise<void> {
  const row = await rowOf(ctx, userId);
  if (!row) return;
  if (await ctx.db.system.get(row.storageId)) await ctx.storage.delete(row.storageId);
  await ctx.db.delete(row._id);
}

/**
 * Upload the signed-in person's picture (Settings › Account, by the site's
 * server action): checked before it's stored, stored, then made theirs. The
 * person, never an agent's token.
 */
export const upload = action({
  args: { bytes: v.bytes(), contentType: v.string() },
  returns: v.null(),
  handler: async (ctx, { bytes, contentType }): Promise<null> => {
    const userId = await personId(ctx);
    if (!userId) throw new ConvexError("Sign in to change your picture.");
    const problem = pictureProblem(bytes, contentType);
    if (problem) throw new ConvexError(problem);
    await limitChanges(ctx, userId);
    const storageId = await ctx.storage.store(new Blob([bytes], { type: contentType }));
    try {
      await ctx.runMutation(internal.avatars.save, { userId, storageId });
    } catch (e) {
      await ctx.storage.delete(storageId);
      throw e;
    }
    return null;
  },
});

export const save = internalMutation({
  args: { userId: v.string(), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { userId, storageId }) => {
    await savePicture(ctx, userId, storageId);
    return null;
  },
});

/** Remove the signed-in person's picture: their initials show again. */
export const remove = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const userId = await personId(ctx);
    if (!userId) throw new ConvexError("Sign in to change your picture.");
    await limitChanges(ctx, userId);
    await removePicture(ctx, userId);
    return null;
  },
});

/** The picture's file and type, if `viewer` may see it. */
export const visible = internalQuery({
  args: { viewer: v.string(), userId: v.string() },
  handler: async (ctx, { viewer, userId }) => {
    if (!(await maySee(ctx, viewer, userId))) return null;
    const row = await rowOf(ctx, userId);
    if (!row) return null;
    const meta = await ctx.db.system.get(row.storageId);
    if (!meta) return null;
    return { storageId: row.storageId, contentType: meta.contentType ?? "image/webp" };
  },
});

/**
 * A person's picture, for the signed-in viewer (the site's /api/picture
 * route): the bytes when it's their own or they share a library, else null.
 */
export const picture = action({
  args: { userId: v.string() },
  returns: v.union(v.null(), v.object({ bytes: v.bytes(), contentType: v.string() })),
  handler: async (ctx, { userId }): Promise<{ bytes: ArrayBuffer; contentType: string } | null> => {
    const viewer = await authUserId(ctx);
    if (!viewer) return null;
    const found: { storageId: Id<"_storage">; contentType: string } | null = await ctx.runQuery(
      internal.avatars.visible,
      { viewer, userId },
    );
    if (!found) return null;
    const blob = await ctx.storage.get(found.storageId);
    if (!blob) return null;
    return { bytes: await blob.arrayBuffer(), contentType: found.contentType };
  },
});
