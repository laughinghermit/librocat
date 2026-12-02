/**
 * Kept files, served by librocat itself, so no storage URL leaves Convex. A
 * file link is signed, lasts one to two hours, and counts the bytes it
 * serves against its library's file transfer a month as it serves them
 * (limits.ts): a link someone shares stops working when it expires, and
 * every byte fetched with it until then was counted. An HTTP action answers
 * at most 20 MiB, so a bigger file comes in parts, a link each, to join in
 * order.
 *
 *   GET <CONVEX_SITE_URL>/files/<token>/<name>   (http.ts)
 *
 * `get_source` (mcp.ts) and the dashboard's source page (sources.ts `read`)
 * hand links out, from mutations: a link's expiry needs the real clock.
 */

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  type ActionCtx,
  httpAction,
  internalMutation,
  type MutationCtx,
} from "./_generated/server";
import { takeTransfer, transferLeft, transferOf, waitFor } from "./limits";
import { hmac, sameToken } from "./signing";

/** The most one link serves: an HTTP action's response is at most 20 MiB. */
export const PART_BYTES = 16 * 1024 * 1024;
const HOUR = 3600;

/** What a link serves: bytes `start` to `end` of a library's stored file, until `exp` (seconds). */
export type FileLink = {
  workspaceId: string;
  storageId: string;
  start: number;
  end: number;
  exp: number;
};

/** A file's links: `download_url` for a file one link serves, else `download_parts`, in order. */
export type Links = { download_url?: string; download_parts?: string[] };
export type Link = (storageId: Id<"_storage">, name: string) => Promise<Links>;

/** The most text one text link serves (a mutation reads it whole). */
export const TEXT_LINK_BYTES = 2_000_000;
/** A text link's token names its source in the file's place: `text_<source's id>`. */
const TEXT = "text_";

/**
 * When a link made at `nowMs` expires, in seconds: the top of the hour after
 * next. It lasts one to two hours, and is the same URL all hour, so a
 * browser's cache keeps a picture it showed.
 */
export const linkExpiry = (nowMs: number) => (Math.floor(nowMs / 1000 / HOUR) + 2) * HOUR;

/** The byte spans a file of `size` is served in: the whole file, or parts of PART_BYTES. */
export function partsOf(size: number): [number, number][] {
  const spans: [number, number][] = [];
  for (let start = 0; start < size; start += PART_BYTES) {
    spans.push([start, Math.min(size, start + PART_BYTES)]);
  }
  return spans;
}

const signed = (body: string) => `librocat file link ${body}`;

/** A link's token: what it serves, and until when, signed with `secret`. */
export async function signLink(link: FileLink, secret: string): Promise<string> {
  const body = [link.workspaceId, link.storageId, link.start, link.end, link.exp].join(".");
  return `${body}.${await hmac(secret, signed(body))}`;
}

/** What a token serves: "forged" unless `secret` signed it as it is, "expired" past its time. */
export async function readLink(
  token: string,
  secret: string,
  nowMs: number,
): Promise<FileLink | "forged" | "expired"> {
  const dot = token.lastIndexOf(".");
  if (dot < 0) return "forged";
  const body = token.slice(0, dot);
  if (!sameToken(token.slice(dot + 1), await hmac(secret, signed(body)))) return "forged";
  const fields = body.split(".");
  if (fields.length !== 5) return "forged";
  const [workspaceId = "", storageId = "", ...numbers] = fields;
  const [start = -1, end = -1, exp = -1] = numbers.map(Number);
  if (![start, end, exp].every(Number.isSafeInteger) || start < 0 || end <= start) return "forged";
  if (exp * 1000 <= nowMs) return "expired";
  return { workspaceId, storageId, start, end, exp };
}

function secret(): string {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("BETTER_AUTH_SECRET is not set on this Convex deployment");
  return s;
}

/** "07" of 12: a part's number, as wide as the count (two digits at least), so names sort. */
const numbered = (n: number, of: number) => String(n).padStart(Math.max(2, String(of).length), "0");

/**
 * Links to a library's files, for an agent or the dashboard. A file bigger
 * than what's left of the library's file transfer for now gets none, and
 * `capped()` says so; the link itself counts what it serves.
 */
export function linker(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
): Link & {
  capped: () => boolean;
  /** A link to a kept source's own text, as plain text, when one answer holds it. */
  text: (src: Doc<"sources">) => Promise<string | undefined>;
} {
  const exp = linkExpiry(Date.now());
  const site = (process.env.CONVEX_SITE_URL ?? "").replace(/\/$/, "");
  const made = new Map<string, Promise<Links>>();
  let room: Promise<number | null> | undefined;
  let capped = false;
  const make = async (storageId: Id<"_storage">, name: string): Promise<Links> => {
    const meta = await ctx.db.system.get(storageId);
    if (!meta || meta.size <= 0) return {};
    room ??= transferLeft(ctx, ws).then((d) => (d ? d.left : null));
    const left = await room;
    if (left !== null && meta.size > left) {
      capped = true;
      return {};
    }
    const spans = partsOf(meta.size);
    const urls = await Promise.all(
      spans.map(async ([start, end], i) => {
        const token = await signLink({ workspaceId: ws._id, storageId, start, end, exp }, secret());
        const file =
          spans.length === 1
            ? name
            : `${name}.part-${numbered(i + 1, spans.length)}-of-${numbered(spans.length, spans.length)}`;
        return `${site}/files/${token}/${encodeURIComponent(file)}`;
      }),
    );
    const [only] = urls;
    return urls.length === 1 && only ? { download_url: only } : { download_parts: urls };
  };
  // A source's own text, for the browser to show as plain text ("Open in browser").
  const text = async (src: Doc<"sources">): Promise<string | undefined> => {
    if (src.workspaceId !== ws._id || src.bytes <= 0 || src.bytes > TEXT_LINK_BYTES) return;
    room ??= transferLeft(ctx, ws).then((d) => (d ? d.left : null));
    const left = await room;
    if (left !== null && src.bytes > left) {
      capped = true;
      return;
    }
    const token = await signLink(
      { workspaceId: ws._id, storageId: `${TEXT}${src._id}`, start: 0, end: src.bytes, exp },
      secret(),
    );
    return `${site}/files/${token}/${encodeURIComponent(`${src.sid}.txt`)}?inline=1`;
  };
  const link: Link = (storageId, name) => {
    const key = `${storageId}/${name}`;
    let links = made.get(key);
    if (!links) {
      links = make(storageId, name);
      made.set(key, links);
    }
    return links;
  };
  return Object.assign(link, { capped: () => capped, text });
}

/**
 * Why a library's files can't move for now: no file links, a link that won't
 * serve, or a file that can't be attached (`retryAfter`, ms, when known).
 */
export function transferUsed(ws: Doc<"workspaces">, retryAfter?: number): string {
  const gb = Math.round(transferOf(ws) / 1_000_000_000);
  // A Team's libraries share its month (teamCover.ts poolKey).
  const team = ws.plan === "team";
  return (
    `${team ? "This library's Team" : "This library"} has used its file transfer for now ` +
    `(${gb} GB a month of files downloaded or attached${team ? ", shared by its libraries" : ""}, ` +
    "refilled day by day)" +
    (retryAfter === undefined
      ? ": the text is here, without file links, which come back as the allowance refills."
      : `: more comes back in ${waitFor(retryAfter)}.`)
  );
}

/** Count a link's bytes against its library's file transfer, before they're served. */
export const take = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    storageId: v.id("_storage"),
    start: v.number(),
    end: v.number(),
  },
  returns: v.union(
    v.object({ status: v.literal(404) }),
    v.object({ status: v.literal(429), message: v.string(), retryAfter: v.number() }),
    v.object({ status: v.literal(200), size: v.number(), contentType: v.string() }),
  ),
  handler: async (ctx, { workspaceId, storageId, start, end }) => {
    const ws = await ctx.db.get(workspaceId);
    const meta = await ctx.db.system.get(storageId);
    if (!ws || !meta || end > meta.size) return { status: 404 as const };
    const taken = await takeTransfer(ctx, ws, end - start);
    if (!taken.ok) {
      const retryAfter = taken.retryAfter ?? 0;
      return { status: 429 as const, message: transferUsed(ws, retryAfter), retryAfter };
    }
    return {
      status: 200 as const,
      size: meta.size,
      contentType: meta.contentType ?? "application/octet-stream",
    };
  },
});

/** A source's text, whole, counted against its library's file transfer as it's served. */
export const takeText = internalMutation({
  args: { workspaceId: v.id("workspaces"), sourceId: v.id("sources") },
  returns: v.union(
    v.object({ status: v.literal(404) }),
    v.object({ status: v.literal(429), message: v.string(), retryAfter: v.number() }),
    v.object({ status: v.literal(200), text: v.string() }),
  ),
  handler: async (ctx, { workspaceId, sourceId }) => {
    const ws = await ctx.db.get(workspaceId);
    const src = await ctx.db.get(sourceId);
    if (!ws || !src || src.workspaceId !== workspaceId || src.bytes > TEXT_LINK_BYTES) {
      return { status: 404 as const };
    }
    const taken = await takeTransfer(ctx, ws, Math.max(1, src.bytes));
    if (!taken.ok) {
      const retryAfter = taken.retryAfter ?? 0;
      return { status: 429 as const, message: transferUsed(ws, retryAfter), retryAfter };
    }
    const rows = await ctx.db
      .query("sourceParts")
      .withIndex("by_source_n", (q) => q.eq("sourceId", src._id))
      .collect();
    return { status: 200 as const, text: rows.map((r) => r.text).join("\n\n") };
  },
});

/**
 * What the browser may show in a tab of its own (`?inline=1`, the dashboard's
 * "Open in browser"), by the stored file's type: a PDF, a picture that can't
 * script (never SVG), and text, always as plain text. Anything else (HTML,
 * XML, SVG, office files, the unknown) is only ever saved.
 */
export function inlineType(contentType: string): { type: string; csp: string } | null {
  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime === "application/pdf") {
    // The browser's own viewer draws it: a sandbox would stop the viewer, so none here.
    return {
      type: mime,
      csp: "default-src 'none'; object-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    };
  }
  if (["image/png", "image/jpeg", "image/webp", "image/gif"].includes(mime)) {
    return {
      type: mime,
      csp: "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    };
  }
  if (mime.startsWith("text/") && !/html|xml|javascript|css/.test(mime)) {
    return { type: "text/plain; charset=utf-8", csp: "sandbox; default-src 'none'" };
  }
  return null;
}

/** What a response the browser shows carries, whatever it is: nothing sniffed, kept, or told where it came from. */
const shown = (csp: string) => ({
  "Content-Disposition": "inline",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": csp,
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
});

const text = (status: number, body: string, headers: Record<string, string> = {}) =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      ...headers,
    },
  });

/** Save-as for a link's name: printable, 200 characters at most, with an ASCII fallback. */
function disposition(name: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it strips
  const clean = name.replace(/[\u0000-\u001f\u007f"\\/]/g, "_").slice(0, 200) || "file";
  const ascii = clean.replace(/[^\x20-\x7e]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(clean)}`;
}

/** A link's bytes, streamed: the whole file, or a part read by its range alone. */
async function bytesOf(ctx: ActionCtx, link: FileLink, size: number) {
  const id = link.storageId as Id<"_storage">;
  if (link.start === 0 && link.end === size) return await ctx.storage.get(id);
  const url = await ctx.storage.getUrl(id);
  if (!url) return null;
  const res = await fetch(url, { headers: { Range: `bytes=${link.start}-${link.end - 1}` } });
  if (res.status === 206 && res.body) return res.body;
  await res.body?.cancel();
  // A storage that ignores ranges (an older self-hosted backend): read up to the part.
  return (await ctx.storage.get(id))?.slice(link.start, link.end) ?? null;
}

/** GET /files/<token>/<name>: a file link (http.ts). */
export const serve = httpAction(async (ctx, req) => {
  const url = new URL(req.url);
  const [token = "", rawName = ""] = url.pathname.slice("/files/".length).split("/");
  const link = await readLink(token, secret(), Date.now());
  if (link === "forged") return text(403, "This isn't a librocat file link.");
  if (link === "expired") {
    return text(410, "This file link expired: get_source hands out a new one.");
  }
  const gone = "This file is gone: it was deleted, or replaced by a newer copy.";
  const wait = (t: { message: string; retryAfter: number }) =>
    text(429, t.message, { "Retry-After": String(Math.max(1, Math.ceil(t.retryAfter / 1000))) });
  // A source's own text: plain text, shown and never run.
  if (link.storageId.startsWith(TEXT)) {
    const got = await ctx.runMutation(internal.files.takeText, {
      workspaceId: link.workspaceId as Id<"workspaces">,
      sourceId: link.storageId.slice(TEXT.length) as Id<"sources">,
    });
    if (got.status === 404) return text(404, gone);
    if (got.status === 429) return wait(got);
    return new Response(got.text, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        ...shown("sandbox; default-src 'none'"),
      },
    });
  }
  const taken = await ctx.runMutation(internal.files.take, {
    workspaceId: link.workspaceId as Id<"workspaces">,
    storageId: link.storageId as Id<"_storage">,
    start: link.start,
    end: link.end,
  });
  if (taken.status === 404) return text(404, gone);
  if (taken.status === 429) return wait(taken);
  const body = await bytesOf(ctx, link, taken.size);
  if (!body) return text(404, gone);
  let name = "file";
  try {
    name = decodeURIComponent(rawName) || name;
  } catch {
    // A name that doesn't decode: the default.
  }
  // `?inline=1`: in a tab of its own, when it's a whole file of a kind that can't script.
  const inline =
    url.searchParams.get("inline") === "1" && link.start === 0 && link.end === taken.size
      ? inlineType(taken.contentType)
      : null;
  if (inline) {
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": inline.type,
        "Content-Length": String(link.end - link.start),
        ...shown(inline.csp),
      },
    });
  }
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": taken.contentType,
      "Content-Length": String(link.end - link.start),
      "Content-Disposition": disposition(name),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": `private, max-age=${Math.max(0, link.exp - Math.floor(Date.now() / 1000))}`,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "Content-Disposition",
    },
  });
});
