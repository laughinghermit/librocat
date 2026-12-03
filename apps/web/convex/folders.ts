/**
 * The library's folders at every depth, and folders as nodes of its graph
 * (docs/okf.md, "Shelves"; docs/cloud.md, "The explorer").
 *
 * A folder is a concept id's part before a `/`: `deploys/runbooks/rollback`
 * sits in `deploys/runbooks`, which is inside `deploys`. Ids with no `/` sit
 * at the root, in no folder. Three derived things keep the explorer's reads
 * O(result), never the concepts:
 *
 * - `folders`: one row a folder, with the concepts directly in it (`count`),
 *   those beneath it at any depth (`total`), and when one last changed.
 *   Moved wherever `shelves` are (shelves.ts moveShelves calls moveFolders).
 * - each concept's `dir`: its folder, so a folder's own concepts page
 *   newest first by an index, without reading what's beneath.
 * - `folderLinks`: how many concepts in one folder link to, or name as
 *   related, a concept in another (folderEdges), moved by every change to a
 *   concept (model.ts reindexConcept calls moveFolderLinks).
 *
 * `rebuildFolders` builds all three for one library from its concepts and
 * marks it `foldersBuilt`; until then the explorer reads a folder from the
 * concepts' ids (a bounded scan; explorer.ts).
 */

import { THESAURUS_ID } from "@librocat/core/library";
import { sortByName } from "@librocat/core/order";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx, type QueryCtx } from "./_generated/server";

// ---- paths, pure ------------------------------------------------------------

/** The folder an id (or a folder) sits in: its part before the last `/`, "" for none. Pure. */
export function dirOf(id: string): string {
  const slash = id.lastIndexOf("/");
  return slash === -1 ? "" : id.slice(0, slash);
}

/** A folder's own name: its last part. Pure. */
export const folderName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** A folder and every folder above it, the top first: "a/b" gives ["a", "a/b"]; "" none. Pure. */
export function ancestorsOf(path: string): string[] {
  if (path === "") return [];
  const parts = path.split("/");
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
}

/** Whether `p` is `path` or beneath it; everything is beneath the root (""). Pure. */
export const beneath = (path: string, p: string) =>
  path === "" || p === path || p.startsWith(`${path}/`);

/** The way down to a folder, for its crumbs: each folder above it and itself, with names. Pure. */
export const crumbsOf = (path: string) =>
  ancestorsOf(path).map((p) => ({ path: p, name: folderName(p) }));

/** The concept the explorer never lists: the thesaurus is librocat's own record. */
const counted = (id: string | null): id is string => id !== null && id !== THESAURUS_ID;

// ---- folders' counts --------------------------------------------------------

/** One folder's change: `count` and `total` move by these (0 and 0: one beneath it changed). */
export type FolderMove = { path: string; count: number; total: number };

/**
 * What a concept's change does to the folders, from its id before (null:
 * new) and after (null: gone): every folder above it, out of the old place
 * and into the new. A folder it stays beneath changes by nothing but its
 * time. Pure.
 */
export function folderMoves(before: string | null, after: string | null): FolderMove[] {
  const out = new Map<string, FolderMove>();
  const move = (id: string, n: number) => {
    const dir = dirOf(id);
    for (const path of ancestorsOf(dir)) {
      const m = out.get(path) ?? { path, count: 0, total: 0 };
      m.total += n;
      if (path === dir) m.count += n;
      out.set(path, m);
    }
  };
  if (counted(before)) move(before, -1);
  if (counted(after)) move(after, 1);
  return [...out.values()];
}

const folderRow = (ctx: QueryCtx, ws: Id<"workspaces">, path: string) =>
  ctx.db
    .query("folders")
    .withIndex("by_workspace_path", (q) => q.eq("workspaceId", ws).eq("path", path))
    .unique();

/**
 * Move the folders for one concept's change (`folderMoves`), at `at`. A
 * folder with nothing left beneath it goes; one not there yet comes.
 */
export async function moveFolders(
  ctx: MutationCtx,
  ws: Id<"workspaces">,
  before: string | null,
  after: string | null,
  at = Date.now(),
) {
  for (const m of folderMoves(before, after)) {
    const row = await folderRow(ctx, ws, m.path);
    const count = Math.max(0, (row?.count ?? 0) + m.count);
    const total = (row?.total ?? 0) + m.total;
    if (row && total > 0) {
      await ctx.db.patch(row._id, {
        count,
        total,
        updatedAt: Math.max(row.updatedAt, at),
      });
    } else if (row) await ctx.db.delete(row._id);
    else if (total > 0) {
      await ctx.db.insert("folders", {
        workspaceId: ws,
        path: m.path,
        parent: dirOf(m.path),
        count,
        total,
        updatedAt: at,
      });
    }
  }
}

/** A folder as the explorer lists it; `about` is its scope note, when it has one. */
export type Folder = {
  path: string;
  count: number;
  total: number;
  updatedAt: number;
  about?: string;
};

/** The longest scope note a folder carries. */
export const ABOUT_MAX = 160;

/**
 * A folder's one line when it has no scope note, from what's in it: its
 * folders' names, then its newest titles ("runbooks, environments · Release
 * process, Feature flags"). Pure.
 */
export function aboutFrom(folders: string[], titles: string[]): string {
  // Two concepts may share a title: say each name once.
  const once = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))].join(", ");
  return [once(folders), once(titles)].filter(Boolean).join(" · ");
}

/** How many folder names and newest titles a derived line reads (`aboutOf`). */
export const ABOUT_NAMES = 3;
export const ABOUT_TITLES = 2;

/**
 * The line under a folder's name: its scope note, else derived from its
 * first ABOUT_NAMES folders and its ABOUT_TITLES newest concepts (two
 * small indexed reads).
 */
export async function aboutOf(ctx: QueryCtx, ws: Id<"workspaces">, f: Folder): Promise<string> {
  if (f.about) return f.about;
  const kids =
    f.total > f.count
      ? await ctx.db
          .query("folders")
          .withIndex("by_workspace_parent_path", (q) =>
            q.eq("workspaceId", ws).eq("parent", f.path),
          )
          .take(ABOUT_NAMES)
      : [];
  const newest =
    f.count > 0
      ? await ctx.db
          .query("concepts")
          .withIndex("by_workspace_dir_updated", (q) => q.eq("workspaceId", ws).eq("dir", f.path))
          .order("desc")
          .take(ABOUT_TITLES)
      : [];
  return aboutFrom(
    kids.map((k) => folderName(k.path)),
    newest.map((d) => d.title ?? d.cid),
  );
}

/** The most folders one folder lists (the rest: `capped`). */
export const FOLDERS_MAX = 200;

/**
 * The folders directly inside `parent` ("" for the top), A to Z
 * (@librocat/core/order, the one order of names: the tree's, the pane's):
 * at most `max`, and whether there are more. Read by path, sorted here.
 */
export async function childFolders(
  ctx: QueryCtx,
  ws: Id<"workspaces">,
  parent: string,
  max = FOLDERS_MAX,
): Promise<{ folders: Folder[]; capped: boolean }> {
  const rows = await ctx.db
    .query("folders")
    .withIndex("by_workspace_parent_path", (q) => q.eq("workspaceId", ws).eq("parent", parent))
    .take(max + 1);
  return {
    folders: foldersInOrder(
      rows.slice(0, max).map(({ path, count, total, updatedAt, about }) => ({
        path,
        count,
        total,
        updatedAt,
        ...(about ? { about } : {}),
      })),
    ),
    capped: rows.length > max,
  };
}

/** Folders A to Z by their own names (the last part of the path), the one order of names. Pure. */
export const foldersInOrder = <F extends { path: string }>(folders: readonly F[]): F[] =>
  sortByName(folders, (f) => f.path.slice(f.path.lastIndexOf("/") + 1));

/** One folder's row, or null when nothing is beneath it. */
export async function folderOf(ctx: QueryCtx, ws: Id<"workspaces">, path: string) {
  const row = await folderRow(ctx, ws, path);
  return row
    ? {
        path: row.path,
        count: row.count,
        total: row.total,
        updatedAt: row.updatedAt,
        ...(row.about ? { about: row.about } : {}),
      }
    : null;
}

// ---- a folder's own concepts ------------------------------------------------

/**
 * The explorer's order of a folder's files: A to Z by name ("title", the
 * site's default since 2026-12-03, and the tree's) or Z to A, when each
 * last changed, or by id ("name": kept for tabs opened before 2026-12-03).
 */
export type FileOrder = "title" | "title-desc" | "newest" | "oldest" | "name";

/** The most files one page holds, and the page when none is asked. */
export const FILES_MAX = 100;
export const FILES_PAGE = 50;

/** A page size asked for, kept within 1..FILES_MAX. Pure. */
export const pageSize = (n: number | undefined) =>
  Math.min(Math.max(1, Math.floor(n ?? FILES_PAGE)), FILES_MAX);

/**
 * One page of the concepts directly in `dir` ("" for the root), by its own
 * index: A to Z or Z to A by name (`titleKey`), newest or oldest first, or
 * by id. Convex's cursor (null first). The thesaurus has no `dir`, so it's
 * never here. A concept without a key (written before 2026-12-03, until
 * migrations.ts backfillTitleKeys has run) comes first A to Z.
 */
export async function filesIn(
  ctx: QueryCtx,
  ws: Id<"workspaces">,
  dir: string,
  opts: { order?: FileOrder; cursor?: string | null; limit?: number } = {},
) {
  const order = opts.order ?? "newest";
  const q =
    order === "title" || order === "title-desc"
      ? ctx.db
          .query("concepts")
          .withIndex("by_workspace_dir_titleKey", (q) => q.eq("workspaceId", ws).eq("dir", dir))
          .order(order === "title" ? "asc" : "desc")
      : order === "name"
        ? ctx.db
            .query("concepts")
            .withIndex("by_workspace_dir_cid", (q) => q.eq("workspaceId", ws).eq("dir", dir))
        : ctx.db
            .query("concepts")
            .withIndex("by_workspace_dir_updated", (q) => q.eq("workspaceId", ws).eq("dir", dir))
            .order(order === "newest" ? "desc" : "asc");
  const page = await q.paginate({ cursor: opts.cursor ?? null, numItems: pageSize(opts.limit) });
  return { docs: page.page, cursor: page.isDone ? null : page.continueCursor };
}

/** The most concept ids a library not yet built reads to show one folder (explorer.ts). */
export const UNBUILT_SCAN = 1_000;

/**
 * A folder read from the concepts' ids, for a library whose folders aren't
 * built yet: the ids beneath `path` (at most UNBUILT_SCAN, by id), the
 * folders directly inside it with their totals, and its own concepts, in
 * the order asked. Pure, over the docs read.
 */
export function folderFromIds<
  D extends { cid: string; title?: string; updatedAt?: number; _creationTime: number },
>(path: string, docs: D[], order: FileOrder = "newest") {
  const kids = new Map<string, Folder>();
  const own: D[] = [];
  for (const d of docs) {
    if (!counted(d.cid) || !beneath(path, d.cid)) continue;
    const dir = dirOf(d.cid);
    const at = d.updatedAt ?? d._creationTime;
    if (dir === path) {
      own.push(d);
      continue;
    }
    if (!beneath(path, dir)) continue;
    const rest = path === "" ? dir : dir.slice(path.length + 1);
    const child = path === "" ? rest.split("/")[0] : `${path}/${rest.split("/")[0]}`;
    if (!child) continue;
    const f = kids.get(child) ?? { path: child, count: 0, total: 0, updatedAt: 0 };
    f.total += 1;
    if (dir === child) f.count += 1;
    f.updatedAt = Math.max(f.updatedAt, at);
    kids.set(child, f);
  }
  return { folders: foldersInOrder([...kids.values()]), files: filesInOrder(own, order) };
}

/**
 * Concepts in a folder's order, in memory (a library not yet built, the
 * waiting ones read by id): A to Z or Z to A by name (its title, else its
 * id, the one order of names), newest or oldest change first, or by id. Pure.
 */
export function filesInOrder<
  D extends { cid: string; title?: string; updatedAt?: number; _creationTime: number },
>(docs: readonly D[], order: FileOrder): D[] {
  if (order === "title" || order === "title-desc") {
    const az = sortByName(docs, (d) => d.title ?? d.cid);
    return order === "title" ? az : az.reverse();
  }
  const when = (d: D) => d.updatedAt ?? d._creationTime;
  return [...docs].sort((a, b) =>
    order === "name"
      ? a.cid < b.cid
        ? -1
        : a.cid > b.cid
          ? 1
          : 0
      : (when(a) - when(b)) * (order === "newest" ? -1 : 1),
  );
}

// ---- folders as graph nodes -------------------------------------------------

/** What folderEdges reads of a concept. */
export type Linking = { cid: string; links: string[]; frontmatter?: unknown };

/** A concept's "see also" ids (frontmatter `related`): strings only. Pure (as model.ts relatedOf). */
function relatedIds(fm: unknown): string[] {
  const r = (fm as { related?: unknown } | null | undefined)?.related;
  return Array.isArray(r) ? r.filter((x): x is string => typeof x === "string" && x !== "") : [];
}

const edgeKey = (from: string, to: string) => `${from}\u0000${to}`;

/**
 * The folder pairs one concept connects: for each concept it links to or
 * names as related (each once), its folder to that one's, when both are
 * folders (not the root) and differ. Keyed `from\0to`, each 1. Pure.
 */
export function folderEdges(row: Linking | null): Map<string, number> {
  const out = new Map<string, number>();
  if (!row || !counted(row.cid)) return out;
  const from = dirOf(row.cid);
  if (from === "") return out;
  for (const t of new Set([...row.links, ...relatedIds(row.frontmatter)])) {
    if (t === row.cid || !counted(t)) continue;
    const to = dirOf(t);
    if (to === "" || to === from) continue;
    const k = edgeKey(from, to);
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

/** How a concept's change moves the folder pairs: each pair's difference, zero ones left out. Pure. */
export function edgeMoves(before: Linking | null, after: Linking | null) {
  const was = folderEdges(before);
  const is = folderEdges(after);
  const out: { from: string; to: string; delta: number }[] = [];
  for (const k of new Set([...was.keys(), ...is.keys()])) {
    const delta = (is.get(k) ?? 0) - (was.get(k) ?? 0);
    if (delta === 0) continue;
    const [from, to] = k.split("\u0000") as [string, string];
    out.push({ from, to, delta });
  }
  return out;
}

/** Move the folder pairs for one concept's change (`edgeMoves`): a pair at 0 goes. */
export async function moveFolderLinks(
  ctx: MutationCtx,
  ws: Id<"workspaces">,
  before: Linking | null,
  after: Linking | null,
) {
  for (const { from, to, delta } of edgeMoves(before, after)) {
    const row = await ctx.db
      .query("folderLinks")
      .withIndex("by_workspace_from_to", (q) =>
        q.eq("workspaceId", ws).eq("from", from).eq("to", to),
      )
      .unique();
    const count = (row?.count ?? 0) + delta;
    if (row && count > 0) await ctx.db.patch(row._id, { count });
    else if (row) await ctx.db.delete(row._id);
    else if (count > 0) await ctx.db.insert("folderLinks", { workspaceId: ws, from, to, count });
  }
}

/**
 * Where another folder shows from an open one: the folder beside the open
 * one's line that holds it. From `api/auth`, `api/keys/rotation` shows as
 * `api/keys` and `billing/x` as `billing`; a folder above the open one
 * shows as itself. Pure.
 */
export function shownFrom(open: string, other: string): string {
  const p = open === "" ? [] : open.split("/");
  const q = other.split("/");
  let i = 0;
  while (i < p.length && i < q.length && p[i] === q[i]) i += 1;
  return q.slice(0, Math.min(i + 1, q.length)).join("/");
}

/** A folder pair as stored. */
export type FolderLink = { from: string; to: string; count: number };

/** The most connected folders one folder lists. */
export const CONNECTED_MAX = 20;

/**
 * The folders an open one is connected to, both ways, from the pairs with
 * one end beneath it and the other outside: each other end as it shows from
 * there (shownFrom), counts summed: the most connected, A to Z by name. The root has none (nothing
 * is outside it). Pure.
 */
export function connectedOf(open: string, rows: FolderLink[], max = CONNECTED_MAX) {
  if (open === "") return [];
  const by = new Map<string, number>();
  for (const r of rows) {
    const fromIn = beneath(open, r.from);
    const toIn = beneath(open, r.to);
    if (fromIn === toIn) continue;
    const end = fromIn ? r.to : r.from;
    // A folder above the open one holds it: it isn't somewhere else to go.
    if (beneath(end, open)) continue;
    const other = shownFrom(open, end);
    by.set(other, (by.get(other) ?? 0) + r.count);
  }
  // The most connected `max`, shown A to Z by name (the one order of names), each its count.
  const most = [...by.entries()]
    .map(([path, count]) => ({ path, name: folderName(path), count }))
    .sort((a, b) => b.count - a.count || (a.path < b.path ? -1 : 1))
    .slice(0, max);
  return sortByName(most, (f) => f.name);
}

/** The most pair rows one read of a folder's links takes, each way. */
export const LINKS_SCAN = 2_000;

/** The pairs with an end beneath `path`, both ways (at most LINKS_SCAN each way), and whether either filled. */
export async function linksAround(ctx: QueryCtx, ws: Id<"workspaces">, path: string) {
  const db = () => ctx.db.query("folderLinks");
  const own = await db()
    .withIndex("by_workspace_from_to", (q) => q.eq("workspaceId", ws).eq("from", path))
    .take(LINKS_SCAN);
  const below = await db()
    .withIndex("by_workspace_from_to", (q) =>
      q.eq("workspaceId", ws).gt("from", `${path}/`).lt("from", `${path}/￿`),
    )
    .take(LINKS_SCAN);
  const into = await db()
    .withIndex("by_workspace_to", (q) => q.eq("workspaceId", ws).eq("to", path))
    .take(LINKS_SCAN);
  const intoBelow = await db()
    .withIndex("by_workspace_to", (q) =>
      q.eq("workspaceId", ws).gt("to", `${path}/`).lt("to", `${path}/￿`),
    )
    .take(LINKS_SCAN);
  // A pair with both ends beneath comes twice: connectedOf drops it either way.
  const rows = [...own, ...below, ...into, ...intoBelow];
  return {
    rows: rows.map(({ from, to, count }) => ({ from, to, count })),
    capped: [own, below, into, intoBelow].some((r) => r.length === LINKS_SCAN),
  };
}

/** The map's caps: top folders, and pairs between them. */
export const MAP_NODES = 60;
export const MAP_EDGES = 300;
/** The most pair rows the map reads. */
export const MAP_SCAN = 5_000;

const top = (path: string) => path.split("/")[0] as string;

/**
 * The library's map: its top folders (the largest MAP_NODES) and how
 * they're connected, every pair rolled up to the top folders at its ends,
 * both ways summed, a folder with itself left out, the most connected
 * first (at most MAP_EDGES). Pure.
 */
export function mapOf(
  folders: { path: string; total: number }[],
  rows: FolderLink[],
  caps = { nodes: MAP_NODES, edges: MAP_EDGES },
) {
  const nodes = [...folders]
    .sort((a, b) => b.total - a.total || (a.path < b.path ? -1 : 1))
    .slice(0, caps.nodes)
    .map((f) => ({ path: f.path, name: folderName(f.path), total: f.total }));
  const shown = new Set(nodes.map((n) => n.path));
  const by = new Map<string, { from: string; to: string; count: number }>();
  for (const r of rows) {
    const [a, b] = [top(r.from), top(r.to)].sort() as [string, string];
    if (a === b || !shown.has(a) || !shown.has(b)) continue;
    const k = edgeKey(a, b);
    const e = by.get(k) ?? { from: a, to: b, count: 0 };
    e.count += r.count;
    by.set(k, e);
  }
  const all = [...by.values()].sort(
    (x, y) => y.count - x.count || (x.from + x.to < y.from + y.to ? -1 : 1),
  );
  return {
    nodes,
    edges: all.slice(0, caps.edges),
    capped: folders.length > caps.nodes || all.length > caps.edges,
  };
}

// ---- what needs the person, by folder ---------------------------------------

/** What `needsByFolder` reads of a Needs you item (libro.ts openShelf). */
export type NeedItem = { kind: string; subject: string; subjects?: string[]; route: string };

/**
 * The person's items (route `person`) by folder: how many are beneath each
 * folder (an item counted once a folder, whatever it touches there), and
 * the concepts one names. A tag pair names none. Pure, over the open shelf
 * already read.
 */
export function needsByFolder(items: NeedItem[]) {
  const folders = new Map<string, number>();
  const concepts = new Set<string>();
  let root = 0;
  for (const it of items) {
    if (it.route !== "person" || it.kind === "synonym") continue;
    const ids = it.subjects?.length ? it.subjects : [it.subject];
    const touched = new Set<string>();
    for (const id of ids) {
      concepts.add(id);
      for (const p of ancestorsOf(dirOf(id))) touched.add(p);
    }
    for (const p of touched) folders.set(p, (folders.get(p) ?? 0) + 1);
    root += 1;
  }
  return { folders, concepts, total: root };
}

// ---- rebuilding -------------------------------------------------------------

/** A rebuild's running count: folders by path, and folder pairs by `from\0to`. */
export type FolderTally = { folders: Folder[]; links: FolderLink[] };

/**
 * Add a page of concepts to a rebuild's running count: each counts in its
 * folder and every folder above it, which changed when its newest changed,
 * and its folder pairs (folderEdges) count. The thesaurus counts nowhere. Pure.
 */
export function tallyFolders(
  tally: FolderTally,
  docs: (Linking & { updatedAt?: number; _creationTime: number })[],
): FolderTally {
  const folders = new Map(tally.folders.map((f) => [f.path, { ...f }]));
  const links = new Map(tally.links.map((l) => [edgeKey(l.from, l.to), { ...l }]));
  for (const d of docs) {
    if (!counted(d.cid)) continue;
    const at = d.updatedAt ?? d._creationTime;
    for (const m of folderMoves(null, d.cid)) {
      const f = folders.get(m.path) ?? { path: m.path, count: 0, total: 0, updatedAt: at };
      f.count += m.count;
      f.total += m.total;
      f.updatedAt = Math.max(f.updatedAt, at);
      folders.set(m.path, f);
    }
    for (const [k, n] of folderEdges(d)) {
      const [from, to] = k.split("\u0000") as [string, string];
      const l = links.get(k) ?? { from, to, count: 0 };
      l.count += n;
      links.set(k, l);
    }
  }
  return {
    folders: [...folders.values()].sort((a, b) => (a.path < b.path ? -1 : 1)),
    links: [...links.values()],
  };
}

/** Make a library's folder and pair rows what `tally` says: changed ones patched, missing ones added, the rest gone. */
export async function writeFolders(ctx: MutationCtx, ws: Id<"workspaces">, tally: FolderTally) {
  let changed = 0;
  const want = new Map(tally.folders.map((f) => [f.path, f]));
  for await (const row of ctx.db
    .query("folders")
    .withIndex("by_workspace_path", (q) => q.eq("workspaceId", ws))) {
    const f = want.get(row.path);
    want.delete(row.path);
    if (!f) {
      await ctx.db.delete(row._id);
      changed += 1;
    } else if (f.count !== row.count || f.total !== row.total || f.updatedAt !== row.updatedAt) {
      await ctx.db.patch(row._id, { count: f.count, total: f.total, updatedAt: f.updatedAt });
      changed += 1;
    }
  }
  for (const f of want.values()) {
    await ctx.db.insert("folders", { workspaceId: ws, parent: dirOf(f.path), ...f });
    changed += 1;
  }
  const pairs = new Map(tally.links.map((l) => [edgeKey(l.from, l.to), l]));
  for await (const row of ctx.db
    .query("folderLinks")
    .withIndex("by_workspace_from_to", (q) => q.eq("workspaceId", ws))) {
    const k = edgeKey(row.from, row.to);
    const l = pairs.get(k);
    pairs.delete(k);
    if (!l) {
      await ctx.db.delete(row._id);
      changed += 1;
    } else if (l.count !== row.count) {
      await ctx.db.patch(row._id, { count: l.count });
      changed += 1;
    }
  }
  for (const l of pairs.values()) {
    await ctx.db.insert("folderLinks", { workspaceId: ws, ...l });
    changed += 1;
  }
  return changed;
}

/** Concepts one rebuild run reads (catalog rows, no bodies), each given its `dir` if it lacks it. */
const REBUILD_PAGE = 300;

const folderV = v.object({
  path: v.string(),
  count: v.number(),
  total: v.number(),
  updatedAt: v.number(),
});
const linkV = v.object({ from: v.string(), to: v.string(), count: v.number() });

/** The `dir` a concept's row should carry: its folder, none for the thesaurus. Pure. */
export const dirField = (cid: string) => (cid === THESAURUS_ID ? undefined : dirOf(cid));

/**
 * Build one library's folders again from its concepts: REBUILD_PAGE a run
 * in id order, each concept given its `dir` when it lacks it, each run
 * scheduling the next with the count so far; the last writes the rows
 * (`writeFolders`) and marks the library `foldersBuilt`. Safe to run
 * again. A concept written while it runs may be counted a run late or
 * early, as rebuildShelves says: run it again when the library is quiet.
 *
 *   pnpm exec convex run folders:rebuildFolders '{"workspaceId":"…"}'
 */
export const rebuildFolders = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    cursor: v.optional(v.union(v.string(), v.null())),
    tally: v.optional(v.object({ folders: v.array(folderV), links: v.array(linkV) })),
  },
  handler: async (ctx, { workspaceId, cursor, tally }) => {
    if (!(await ctx.db.get(workspaceId))) return { done: true, folders: 0, changed: 0 };
    const page = await ctx.db
      .query("concepts")
      .withIndex("by_workspace_cid", (q) => q.eq("workspaceId", workspaceId))
      .paginate({ cursor: cursor ?? null, numItems: REBUILD_PAGE });
    for (const d of page.page) {
      const dir = dirField(d.cid);
      if (d.dir !== dir) await ctx.db.patch(d._id, { dir });
    }
    const next = tallyFolders(tally ?? { folders: [], links: [] }, page.page);
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.folders.rebuildFolders, {
        workspaceId,
        cursor: page.continueCursor,
        tally: next,
      });
      return { done: false, folders: next.folders.length, changed: 0 };
    }
    const changed = await writeFolders(ctx, workspaceId, next);
    await ctx.db.patch(workspaceId, { foldersBuilt: true });
    return { done: true, folders: next.folders.length, changed };
  },
});

/** Delete a slice of a library's folder and pair rows (model.ts deleteSome): true when none are left. */
export async function deleteFolders(ctx: MutationCtx, ws: Id<"workspaces">, budget: number) {
  const rows = await ctx.db
    .query("folders")
    .withIndex("by_workspace_path", (q) => q.eq("workspaceId", ws))
    .take(budget);
  for (const r of rows) await ctx.db.delete(r._id);
  if (rows.length === budget) return false;
  const pairs = await ctx.db
    .query("folderLinks")
    .withIndex("by_workspace_from_to", (q) => q.eq("workspaceId", ws))
    .take(budget);
  for (const p of pairs) await ctx.db.delete(p._id);
  return pairs.length < budget;
}

/** A concept row as the explorer lists it: what it is, when it changed, and who wrote it (author keys). */
export function fileOf(d: Doc<"concepts">) {
  return {
    id: d.cid,
    title: d.title ?? d.cid,
    type: d.type,
    updatedAt: d.updatedAt ?? d._creationTime,
    authors: d.authors ?? [],
  };
}
