/**
 * The Library as a file explorer (docs/cloud.md, "The explorer"): four
 * roots, Needs you, Concepts, Files, and History. Concepts' folders and
 * files are the library's folders at every depth (folders.ts), each a node
 * of the graph; a file opens as a concept (dashboard.ts concept). Search and
 * Ask stay dashboard.ts `library` and `ask`, whose hits carry their `dir`.
 *
 * Each is one counted call (metered.ts), membership-checked as dashboard.ts
 * is (a Reader reads), and one bounded read set: indexed reads sized by
 * what they return, never a library's concepts. A library whose folders
 * aren't built yet (workspaces.foldersBuilt, migrations.ts backfillFolders)
 * reads a folder from its concepts' ids instead, at most
 * folders.ts UNBUILT_SCAN of them, and the tree from its shelves.
 */

import { THESAURUS_ID } from "@librocat/core/library";
import { sortByName } from "@librocat/core/order";
import { ConvexError, v } from "convex/values";
import { fileKindWords } from "../src/lib/groups";
import {
  dayStartAt,
  lastDay,
  nearestPeriod,
  periodAt,
  periodChildren,
  periodStartAt,
  spanKind,
  spanOf,
  type Unit,
  unitUnder,
} from "../src/lib/history-periods";
import { paintPlan } from "../src/lib/tree-open";
import type { Doc, Id } from "./_generated/dataModel";
import { type MutationCtx, mutation, type QueryCtx } from "./_generated/server";
import { appLabel } from "./apps";
import { agentWork, conceptsNamed } from "./dashboard";
import { surfaced } from "./errors";
import {
  aboutOf,
  beneath,
  childFolders,
  connectedOf,
  crumbsOf,
  dirOf,
  type FileOrder,
  type Folder,
  filesIn,
  filesInOrder,
  folderFromIds,
  folderName,
  folderOf,
  foldersInOrder,
  linksAround,
  MAP_SCAN,
  mapOf,
  needsByFolder,
  pageSize,
  UNBUILT_SCAN,
} from "./folders";
import { openShelf } from "./libro";
import { roleIn } from "./membership";
import { metered } from "./metered";
import * as model from "./model";
import { notesByRequest, notesOut } from "./notes";
import { nameOf, peopleOf } from "./people";
import type { Group } from "./routing";
import { shelvesOf } from "./shelves";
import { roomBytes } from "./sources";
import { authUserId, requireWorkspace } from "./workspaces";

const DAY = 86_400_000;

/** A folder path as asked: no slashes at its ends; "" is the root. */
function pathArg(path: string | undefined): string {
  const p = (path ?? "").trim().replace(/^\/+|\/+$/g, "");
  if (p.length > 500 || p.includes("//")) throw new ConvexError("not a folder");
  return p;
}

// "title" and "title-desc" (A to Z, Z to A) added 2026-12-03, "title" the site's default; "name"
// (by id) kept for tabs opened before 2026-12-03.
const orderV = v.optional(
  v.union(
    v.literal("title"),
    v.literal("title-desc"),
    v.literal("newest"),
    v.literal("oldest"),
    v.literal("name"),
  ),
);

/** Who the signed-in person is here: their role, and whether they decide what waits. */
async function viewer(ctx: QueryCtx, ws: Doc<"workspaces">) {
  const me = await authUserId(ctx);
  const role = me !== null ? await roleIn(ctx, ws, me) : null;
  // While the library approves changes, only those who approve decide (libro.ts decideProposal).
  const decides =
    !ws.approvals || role === "admin" || (role === "editor" && ws.editorApprovals === true);
  return { me: me ?? undefined, role, decides };
}

/**
 * Who wrote a row, from its author keys: the last person to join its
 * authors by name, and the last agent by its app. One read of the people
 * the page names, however many rows.
 */
async function whoWrote(ctx: QueryCtx, rows: { authors: string[] }[]) {
  const people = await peopleOf(
    ctx,
    rows.flatMap((r) => r.authors.filter((k) => k.startsWith("human:")).map((k) => k.slice(6))),
  );
  return (keys: string[]) => {
    const human = keys.findLast((k) => k.startsWith("human:"));
    const agent = keys.findLast((k) => !/^(human|process):/.test(k) && k !== "agent");
    const libro = !human && !agent && keys.some((k) => k.startsWith("process:"));
    return {
      by: { name: human ? nameOf(people.get(human.slice(6))) : libro ? "Libro" : null },
      client: agent ? appLabel(agent) : null,
    };
  };
}

/** The open shelf, every kind, and what needs the person by folder (folders.ts needsByFolder). */
async function needsHere(ctx: MutationCtx, ws: Doc<"workspaces">) {
  const shelf = await openShelf(ctx, ws._id, { all: true });
  return { shelf, needs: needsByFolder(shelf) };
}

type Needs = ReturnType<typeof needsByFolder>;

/**
 * The first item waiting for the person on each concept (as needsByFolder
 * counts them: a person's, not a tag pair), with what its Needs you
 * address needs. Pure, over the open shelf already read.
 */
export function waitsOn(
  shelf: {
    id: string;
    kind: string;
    group: string;
    route: string;
    subject: string;
    subjects?: string[];
    request?: string;
  }[],
) {
  const out = new Map<string, { id: string; kind: string; group: string; request?: string }>();
  for (const p of shelf) {
    if (p.route !== "person" || p.kind === "synonym") continue;
    for (const id of p.subjects?.length ? p.subjects : [p.subject]) {
      if (!out.has(id)) {
        out.set(id, {
          id: p.id,
          kind: p.kind,
          group: p.group,
          ...(p.request ? { request: p.request } : {}),
        });
      }
    }
  }
  return out;
}

/** A folder as the explorer lists it: its name, counts, when it changed, and what needs the person beneath it. */
const folderRowOf = (f: Folder, needs: Needs) => ({
  path: f.path,
  name: folderName(f.path),
  count: f.count,
  total: f.total,
  updatedAt: f.updatedAt,
  needs: needs.folders.get(f.path) ?? 0,
  // Its scope note, when it has one.
  about: f.about ?? null,
});

/** The top folders of a library not yet built, from its shelves: each shelf's concepts as its total. */
async function topFromShelves(ctx: QueryCtx, ws: Id<"workspaces">) {
  const { shelves, more } = await shelvesOf(ctx, ws);
  return {
    folders: foldersInOrder(
      shelves
        .filter((s) => s.shelf !== "")
        .map((s) => ({ path: s.shelf, count: 0, total: s.count, updatedAt: s.updatedAt })),
    ),
    capped: more,
  };
}

/** The most files the tree lists under one folder; the rest are a "Show all" away, in the pane. */
export const TREE_FILES = 20;

/**
 * The first concepts directly in a folder A to Z, as the tree lists them
 * under it (at most TREE_FILES): the pane's default order, so both sides
 * agree.
 */
async function treeFiles(ctx: QueryCtx, ws: Id<"workspaces">, path: string, needs: Needs) {
  const { docs } = await filesIn(ctx, ws, path, { order: "title", limit: TREE_FILES });
  return docs
    .filter((d) => d.cid !== THESAURUS_ID)
    .map((d) => ({ id: d.cid, title: d.title ?? d.cid, needs: needs.concepts.has(d.cid) }));
}

/**
 * The explorer's four roots with their counts, and what the screen around
 * them needs: the person's role, whether an agent is connected, the plan's
 * file size and links, the library's room and counts. A few counted rows,
 * the open shelf, and the top folders.
 */
export const tree = mutation({
  // All optional: tabs opened before 2026-12-02 send `{}` and get the roots alone.
  args: {
    // What each library's tree had open (a cookie, by library id): no longer read; the tree
    // paints only the way below. Kept for tabs opened before 2026-12-03, whose server sends it.
    open: v.optional(v.record(v.string(), v.array(v.string()))),
    // The way down to the address (lib/explorer.ts wayAbove): painted open, its folders read
    // here (at most PAINT_FOLDERS).
    way: v.optional(v.array(v.string())),
    // The viewer's minutes behind UTC, where the address says it (History's `?tz=`): History's
    // branches on the way are read in it. Without it they paint closed and read when opened.
    tz: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const ws = await requireWorkspace(ctx);
    const who = await viewer(ctx, ws);
    const plan = paintPlan((args.way ?? []).slice(0, 24));
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        const { shelf, needs } = await needsHere(c, ws);
        const status = await model.statusOf(c, ws, shelf.length);
        const total = Math.max(0, ws.conceptCount - (status.by_type.Thesaurus ?? 0));
        const top = ws.foldersBuilt
          ? await childFolders(c, ws._id, "")
          : await topFromShelves(c, ws._id);
        const filed = top.folders.reduce((n, f) => n + f.total, 0);
        const kinds = await model.topCounts(c, ws._id, "source_kind", 50);
        const unfiled = Math.max(0, total - filed);
        const person = shelf.filter((p) => p.route === "person");
        const work = await agentWork(c, ws, shelf, who.me);
        return {
          needs: {
            // What waits for the person: every item, a tag pair (on no concept) too.
            count: person.length,
            // Its folders, as the tree lists them: each group's count, and what waits for an agent.
            groups: GROUPS.map((g) => ({
              ...g,
              count: person.filter((p) => p.group === g.group).length,
            })),
            agent: work.count,
            // The dots: the concepts something waits on for a person, and how many items
            // beneath each folder. A person's note for agents is an agent's to do: no dot.
            marks: {
              concepts: [...needs.concepts],
              folders: [...needs.folders.entries()],
              // Concepts that exist only as a waiting change request: the tree lists
              // each in its folder, marked new, and opens it to what's proposed.
              adds: shelf.flatMap((p) =>
                "parts" in p && p.parts
                  ? p.parts
                      .filter((x) => x.kind === "add")
                      .map((x) => ({
                        id: x.subject,
                        title: x.title ?? x.subject,
                        request: p.request as string,
                        change: x.id,
                      }))
                  : [],
              ),
            },
          },
          concepts: {
            total,
            // The concepts at the root, in no folder (exact unless `capped`).
            unfiled,
            folders: top.folders.map((f) => folderRowOf(f, needs)),
            // The first of those concepts, for the tree (at most TREE_FILES).
            files: unfiled > 0 && ws.foldersBuilt ? await treeFiles(c, ws._id, "", needs) : [],
            capped: top.capped,
          },
          files: { total: ws.sourceCount ?? 0, kinds: kindsOf(kinds) },
          history: {},
          // What the tree paints open (lib/tree-open.ts paintPlan), and those branches' folders
          // and files (one not read here paints closed, and reads when pressed).
          open: plan.open,
          opened: await Promise.all(
            plan.folders.map((p) => branchOf(c, ws, pathArg(p), true, needs)),
          ),
          // History's branches on the way, where the viewer's zone is known.
          periods: args.tz === undefined ? [] : await periodsOnWay(c, ws, plan.periods, args.tz),
          built: ws.foldersBuilt === true,
          role: who.role,
          decides: who.decides,
          approvals: ws.approvals === true,
          editorApprovals: ws.editorApprovals === true,
          plan: ws.plan,
          agentConnected:
            (await c.db
              .query("agents")
              .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
              .first()) !== null,
          status,
          // Of the library's room: on a Team, less what its other libraries keep.
          room: await roomBytes(c, ws),
          maxFileBytes: model.SELF_HOST ? null : model.maxFileBytes(ws.plan),
          canSaveLinks: model.paidFeatures(ws.plan),
        };
      }),
    );
  },
});

/** The kinds of files with their names and counts, A to Z by name (the one order of names). Pure. */
export const kindsOf = (counts: Record<string, number>) =>
  sortByName(
    Object.entries(counts).map(([kind, count]) => ({ kind, label: fileKindWords(kind), count })),
    (k) => k.label,
  );

/**
 * One folder ("" for Concepts' root): the way down to it, its folders
 * first (all, up to folders.ts FOLDERS_MAX, by name), then a page of its
 * own concepts (`limit`, at most 100) newest first, oldest first, or by
 * id, the folders it's connected to (both ways, the most first), and how
 * many concepts are beneath it. `needs`: what waits for the person beneath
 * a folder, or on a file.
 */
/** The most concepts a folder read as one page brings at a time, bodies and all. */
const READ_PAGE = 20;

/** The most waiting concepts a folder's first page brings ahead of the rest. */
export const WAITING_FIRST = 100;

/** The concepts directly in `path` that something waits on for the person, by id, at most WAITING_FIRST. Pure. */
export const waitingIn = (path: string, waiting: Iterable<string>) =>
  [...waiting]
    .filter((id) => id !== THESAURUS_ID && dirOf(id) === path)
    .sort()
    .slice(0, WAITING_FIRST);

/** Concepts in a folder's order (folders.ts filesInOrder). Pure. */
export const inOrder = filesInOrder;

export const folder = mutation({
  args: {
    path: v.string(),
    cursor: v.optional(v.union(v.string(), v.null())),
    order: orderV,
    limit: v.optional(v.number()),
    /**
     * Each listed concept with its `body` too: the folder read as one page
     * (the dashboard's Read view, removed 2026-12-02). One body row a
     * concept of the page, so O(page), READ_PAGE at most. Kept for tabs
     * opened before 2026-12-02; remove it in a later release.
     */
    bodies: v.optional(v.boolean()),
    /**
     * The concepts something waits on for the person, first (in `order`),
     * then the rest in `order`: the first page brings them, read by id
     * from the open shelf already read (at most WAITING_FIRST), and no
     * page repeats them. Added 2026-12-02; the site stopped sending it
     * 2026-12-03 (one order, A to Z, as the tree's). Kept for tabs opened
     * before 2026-12-03; remove it in a later release.
     */
    waiting: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const ws = await requireWorkspace(ctx);
    const path = pathArg(args.path);
    // Newest first when none is asked: kept for tabs opened before 2026-12-03, which send none
    // for that order. The site sends "title" (A to Z) as its default since.
    const order: FileOrder = args.order ?? "newest";
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        const { shelf, needs } = await needsHere(c, ws);
        const waits = waitsOn(shelf);
        const limit = args.bodies
          ? Math.min(pageSize(args.limit), READ_PAGE)
          : pageSize(args.limit);
        let kids: { folders: Folder[]; capped: boolean };
        let docs: Doc<"concepts">[];
        let cursor: string | null;
        let connected: ReturnType<typeof connectedOf> = [];
        let total: number;
        let count: number;
        if (ws.foldersBuilt) {
          kids = await childFolders(c, ws._id, path);
          const page = await filesIn(c, ws._id, path, { order, cursor: args.cursor, limit });
          docs = page.docs;
          cursor = page.cursor;
          if (path) {
            const row = await folderOf(c, ws._id, path);
            total = row?.total ?? 0;
            count = row?.count ?? 0;
            connected = connectedOf(path, (await linksAround(c, ws._id, path)).rows);
          } else {
            const status = await model.topCounts(c, ws._id, "type");
            total = Math.max(0, ws.conceptCount - (status.Thesaurus ?? 0));
            count = Math.max(0, total - kids.folders.reduce((n, f) => n + f.total, 0));
          }
        } else {
          // Not built yet: from the ids beneath it, at most UNBUILT_SCAN (by id), paged by offset.
          const scan = await c.db
            .query("concepts")
            .withIndex("by_workspace_cid", (q) =>
              path
                ? q.eq("workspaceId", ws._id).gt("cid", `${path}/`).lt("cid", `${path}/￿`)
                : q.eq("workspaceId", ws._id),
            )
            .take(UNBUILT_SCAN);
          const read = folderFromIds(path, scan, order);
          const from = model.parseOffsetCursor(args.cursor ?? null);
          kids = { folders: read.folders, capped: scan.length === UNBUILT_SCAN };
          docs = read.files.slice(from, from + limit);
          cursor = from + limit < read.files.length ? `o:${from + limit}` : null;
          total = scan.filter((d) => d.cid !== THESAURUS_ID && beneath(path, d.cid)).length;
          count = read.files.length;
        }
        if (args.waiting) {
          const here = new Set(waitingIn(path, needs.concepts));
          docs = docs.filter((d) => !here.has(d.cid));
          if (!args.cursor && here.size > 0) {
            const found = await Promise.all([...here].map((id) => model.getByCid(c, ws._id, id)));
            docs = [
              ...inOrder(
                found.filter((d) => d !== null),
                order,
              ),
              ...docs,
            ];
          }
        }
        const rows = docs.filter((d) => d.cid !== THESAURUS_ID);
        const bodies = args.bodies
          ? await Promise.all(rows.map((d) => model.bodyOf(c, ws._id, d.cid)))
          : null;
        const who = await whoWrote(
          c,
          rows.map((d) => ({ authors: d.authors ?? [] })),
        );
        return {
          path,
          name: path ? folderName(path) : "",
          crumbs: crumbsOf(path),
          // Each with its line: its scope note, else what's in it (folders.ts aboutOf).
          folders: await Promise.all(
            kids.folders.map(async (f) => ({
              ...folderRowOf(f, needs),
              line: ws.foldersBuilt ? await aboutOf(c, ws._id, f) : "",
            })),
          ),
          about:
            path && ws.foldersBuilt ? ((await folderOf(c, ws._id, path))?.about ?? null) : null,
          capped: kids.capped,
          files: rows.map((d, i) => ({
            ...(bodies ? { body: bodies[i]?.body ?? "" } : {}),
            id: d.cid,
            title: d.title ?? d.cid,
            type: d.type,
            description: d.description ?? null,
            status: d.status,
            updatedAt: d.updatedAt ?? d._creationTime,
            ...who(d.authors ?? []),
            needs: needs.concepts.has(d.cid),
            // The first item waiting for the person on it: its list says what, and links to it.
            waits: waits.get(d.cid) ?? null,
          })),
          connected,
          total,
          count,
          needs: path ? (needs.folders.get(path) ?? 0) : needs.total,
          cursor,
          built: ws.foldersBuilt === true,
        };
      }),
    );
  },
});

/**
 * The folders directly inside one, for opening a branch of the tree: as
 * `folder` lists them. `files`: its newest concepts too (at most
 * TREE_FILES), and how many it holds (`count`).
 */
export const children = mutation({
  args: { path: v.string(), files: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const ws = await requireWorkspace(ctx);
    const path = pathArg(args.path);
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        const { needs } = await needsHere(c, ws);
        return await branchOf(c, ws, path, args.files === true, needs);
      }),
    );
  },
});

/** One folder's branch of the tree: its folders and, with `files`, its first files and count. */
async function branchOf(
  c: MutationCtx,
  ws: Doc<"workspaces">,
  path: string,
  files: boolean,
  needs: Awaited<ReturnType<typeof needsHere>>["needs"],
) {
  let kids: { folders: Folder[]; capped: boolean };
  if (ws.foldersBuilt) kids = await childFolders(c, ws._id, path);
  else if (!path) kids = await topFromShelves(c, ws._id);
  else {
    const scan = await c.db
      .query("concepts")
      .withIndex("by_workspace_cid", (q) =>
        q.eq("workspaceId", ws._id).gt("cid", `${path}/`).lt("cid", `${path}/￿`),
      )
      .take(UNBUILT_SCAN);
    kids = {
      folders: folderFromIds(path, scan).folders,
      capped: scan.length === UNBUILT_SCAN,
    };
  }
  const own = files && ws.foldersBuilt;
  return {
    path,
    folders: kids.folders.map((f) => folderRowOf(f, needs)),
    capped: kids.capped,
    files: own ? await treeFiles(c, ws._id, path, needs) : [],
    count: own && path ? ((await folderOf(c, ws._id, path))?.count ?? 0) : 0,
  };
}

/**
 * The kept files, one kind or all (`limit`, at most 100 a page), A to Z by
 * title (`order: "title"`, the site's since 2026-12-03, by `titleKey`; a
 * file from before without one comes first until migrations.ts
 * backfillTitleKeys has run) or newest first: each with who added it and
 * how many concepts cite it (up to 100 counted), and every kind with its
 * count.
 */
export const files = mutation({
  args: {
    kind: v.optional(v.string()),
    cursor: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
    // Added 2026-12-03. Without it, newest first: kept for tabs opened before 2026-12-03.
    order: v.optional(v.union(v.literal("title"), v.literal("newest"))),
  },
  handler: async (ctx, args) => {
    const ws = await requireWorkspace(ctx);
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        const kind = args.kind?.trim();
        const az = args.order === "title";
        const q = az
          ? kind
            ? c.db
                .query("sources")
                .withIndex("by_workspace_kind_titleKey", (q) =>
                  q.eq("workspaceId", ws._id).eq("kind", kind),
                )
                .order("asc")
            : c.db
                .query("sources")
                .withIndex("by_workspace_titleKey", (q) => q.eq("workspaceId", ws._id))
                .order("asc")
          : kind
            ? c.db
                .query("sources")
                .withIndex("by_workspace_kind_updated", (q) =>
                  q.eq("workspaceId", ws._id).eq("kind", kind),
                )
                .order("desc")
            : c.db
                .query("sources")
                .withIndex("by_workspace_updated", (q) => q.eq("workspaceId", ws._id))
                .order("desc");
        const page = await q.paginate({
          cursor: args.cursor ?? null,
          numItems: pageSize(args.limit),
        });
        const addedBy = (s: Doc<"sources">) => [
          ...(s.userId ? [`human:${s.userId}`] : []),
          ...(s.client ? [s.client] : []),
        ];
        const who = await whoWrote(
          c,
          page.page.map((s) => ({ authors: addedBy(s) })),
        );
        const files = [];
        for (const s of page.page) {
          files.push({
            id: s.sid,
            title: s.title,
            kind: s.kind,
            label: fileKindWords(s.kind),
            bytes: s.fileBytes ?? s.bytes,
            // Where it came from, for its row's second line: its file's name, else its address.
            ...((s.filename ?? s.location) ? { from: s.filename ?? s.location } : {}),
            ...(s.mime ? { mime: s.mime } : {}),
            status: s.status ?? "ready",
            updatedAt: s.updatedAt,
            ...who(addedBy(s)),
            cited: (await model.citersOf(c, ws._id, s, 100)).length,
          });
        }
        return {
          kinds: kindsOf(await model.topCounts(c, ws._id, "source_kind", 50)),
          files,
          cursor: page.isDone ? null : page.continueCursor,
        };
      }),
    );
  },
});

/** What each group asks of the person, in the order Needs you shows them. */
const GROUPS: { group: Group; label: string }[] = [
  { group: "approve_change", label: "Approve changes" },
  { group: "check_merge", label: "Check merges" },
  { group: "confirm", label: "Confirm" },
  { group: "retire", label: "Retire" },
];

/**
 * Needs you: what waits for the person, by group (each with its count),
 * and what waits for an agent (its count, and the questions and files
 * among it). `items` are the open shelf's (libro.ts openShelf), every
 * kind, each with its route, group, folder, whether Libro is sure, who
 * did an agent's part and who took it, and for a change request its
 * request, title, changes and whether it's out of date; one `group` only
 * when asked. `titles`: the concepts they name.
 */
export const needs = mutation({
  args: {
    group: v.optional(
      v.union(
        v.literal("approve_change"),
        v.literal("check_merge"),
        v.literal("confirm"),
        v.literal("retire"),
      ),
    ),
  },
  handler: async (ctx, { group }) => {
    const ws = await requireWorkspace(ctx);
    const who = await viewer(ctx, ws);
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        const shelf = await openShelf(c, ws._id, { all: true, viewer: who.me });
        const person = shelf.filter((p) => p.route === "person");
        const work = await agentWork(c, ws, shelf, who.me);
        // A change request an agent wrote for a person's note carries it (notes.ts).
        const answers = await notesByRequest(c, ws._id);
        const items = shelf
          .filter((p) => !group || p.group === group)
          .map((p) => {
            const note = "request" in p && p.request ? answers.get(p.request) : undefined;
            return {
              ...p,
              dir: p.kind === "synonym" ? null : dirOf(p.subject),
              ...(note ? { note: { id: note.id, text: note.text, by: note.by, at: note.at } } : {}),
            };
          });
        return {
          groups: GROUPS.map((g) => ({
            ...g,
            count: person.filter((p) => p.group === g.group).length,
          })),
          count: person.length,
          waiting_for_agent: {
            count: work.count,
            questions: work.gaps,
            files: work.files,
            returned: work.returned,
            // People's notes for agents ("Request a change"), oldest first.
            asks: await notesOut(c, ws._id, work.notes),
          },
          items,
          titles: await model.titlesOf(
            c,
            ws._id,
            // Every concept a request of several touches, for its files in the tree.
            items.flatMap((p) => [
              ...conceptsNamed(p),
              ...(("subjects" in p ? p.subjects : undefined) ?? []),
            ]),
            new Map(),
          ),
          decides: who.decides,
          approvals: ws.approvals === true,
        };
      }),
    );
  },
});

/** The most of a library's changes one day's History reads, from that day on. */
export const HISTORY_DAY_SCAN = 300;

/** A day ("YYYY-MM-DD") where the person is (`offset`: minutes east of UTC) as its first ms. Pure. */
export function dayStart(day: string, offset = 0): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const at = m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : Number.NaN;
  if (!m || !Number.isFinite(at)) throw new ConvexError(`${day} is not a day: use YYYY-MM-DD`);
  return at - offset * 60_000;
}

/** The day ("YYYY-MM-DD") a moment falls on where the person is. Pure. */
export const dayOf = (at: number, offset = 0) =>
  new Date(at + offset * 60_000).toISOString().slice(0, 10);

/** How many of `rows` fall on each day, the newest day first. Pure. */
export function daysOf(rows: { at: number }[], offset = 0) {
  const by = new Map<string, number>();
  for (const r of rows) {
    const d = dayOf(r.at, offset);
    by.set(d, (by.get(d) ?? 0) + 1);
  }
  return [...by.entries()]
    .map(([day, count]) => ({ day, count }))
    .sort((a, b) => (a.day < b.day ? 1 : -1));
}

/** The most periods one read lists: years ever, months of a year (12), days of a month (31). */
export const PERIODS_MAX = 60;

/**
 * The library's revisions by their own time (`recordedAt`: when the change
 * was made, an import's as it came), between `lo` and `hi` (ms, `hi`
 * excluded). A revision not yet given its time (before
 * migrations:backfillRecordedAt) is left out: the index puts it before 0.
 */
const byRecorded = (ctx: QueryCtx, ws: Id<"workspaces">, lo?: number, hi?: number) =>
  ctx.db.query("revisions").withIndex("by_workspace_recorded", (q) => {
    const from = q.eq("workspaceId", ws).gte("recordedAt", lo ?? 0);
    return hi === undefined ? from : from.lt("recordedAt", hi);
  });

/**
 * Which years, months or days hold changes, newest first, between `lo`
 * and `hi` (ms, `hi` excluded): by when each change was made
 * (`recordedAt`, byRecorded), one index seek a period: the
 * newest change before the bound names its period, and the next seek
 * starts where that period begins. O(periods found), never a scan. `tz`:
 * the viewer's minutes behind UTC.
 */
export async function periodsBetween(
  ctx: QueryCtx,
  ws: Id<"workspaces">,
  unit: Unit,
  tz: number,
  lo?: number,
  hi?: number,
): Promise<string[]> {
  return (await periodsFound(ctx, ws, unit, tz, lo, hi)).map((p) => p.key);
}

/** periodsBetween's periods, each with when its newest change was made (the seek's own row). */
async function periodsFound(
  ctx: QueryCtx,
  ws: Id<"workspaces">,
  unit: Unit,
  tz: number,
  lo?: number,
  hi?: number,
): Promise<{ key: string; at: number }[]> {
  const out: { key: string; at: number }[] = [];
  let bound = hi;
  while (out.length < PERIODS_MAX) {
    const r = await byRecorded(ctx, ws, lo, bound).order("desc").first();
    if (!r) break;
    const at = model.revisionAt(r);
    const key = periodAt(at, unit, tz);
    out.push({ key, at });
    bound = periodStartAt(key, tz);
  }
  return out;
}

/** The most changes a week's or a day's row counts; past it, its row says "100+". */
export const PERIOD_COUNT_CAP = 100;

/**
 * One period of History as a folder (the pane's list of what's under it,
 * docs/design.md "History"): History's years, a year's months, a month's
 * weeks, or a week's days, each with when its last change was made and, for
 * a week or a day, how many changes it holds (up to PERIOD_COUNT_CAP,
 * `more` past it). `from`/`to`: the period (none: History; a run of days
 * that is no period shows the smallest that holds it); a day lists its
 * changes through `history`. The keys found (`periods`) are what the tree
 * lists under it too (history-periods.ts periodChildren, one list for
 * both). One counted call: one index seek a period found (periodsBetween),
 * and for a week's or a day's row one read of at most 101 index entries.
 * Added 2026-12-03. `offset`: the person's minutes east of UTC.
 */
export const historyFolder = mutation({
  args: {
    from: v.optional(v.string()),
    to: v.optional(v.string()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, { from, to, offset }) => {
    const ws = await requireWorkspace(ctx);
    const east = Math.max(-14 * 60, Math.min(14 * 60, Math.round(offset ?? 0)));
    const behind = -east;
    const asked = spanOf(from, to);
    if ((from !== undefined || to !== undefined) && !asked) {
      throw new ConvexError("from and to are days, YYYY-MM-DD, from first");
    }
    const period = nearestPeriod(asked);
    const kind = period ? spanKind(period) : "history";
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        if (kind === "day" || kind === "days")
          return { period: period ?? null, periods: null, facts: {} };
        const unit: Unit = kind === "history" ? "year" : kind === "year" ? "month" : "day";
        const found = await periodsFound(
          c,
          ws._id,
          unit,
          behind,
          period ? dayStartAt(period.from, behind) : undefined,
          period ? dayStartAt(period.to, behind) + DAY : undefined,
        );
        const keys = found.map((p) => p.key);
        const facts: Record<string, { at: number; count: number | null; more: boolean }> = {};
        for (const child of periodChildren(period, keys)) {
          // Its last change: the newest the seeks found inside it (a week's, its days').
          const at = Math.max(
            0,
            ...found
              .filter((p) => {
                const day = periodAt(p.at, "day", behind);
                return day >= child.span.from && day <= child.span.to;
              })
              .map((p) => p.at),
          );
          let count: number | null = null;
          let more = false;
          // A week's or a day's changes are counted, up to the cap; a month's or a year's
          // would mean reading every change in it, so their rows leave the count out.
          if (kind === "month" || kind === "week") {
            const read = await byRecorded(
              c,
              ws._id,
              dayStartAt(child.span.from, behind),
              dayStartAt(child.span.to, behind) + DAY,
            ).take(PERIOD_COUNT_CAP + 1);
            count = Math.min(read.length, PERIOD_COUNT_CAP);
            more = read.length > PERIOD_COUNT_CAP;
          }
          facts[child.value] = { at, count, more };
        }
        return { period: period ?? null, periods: { unit, keys }, facts };
      }),
    );
  },
});

/** A unit's periods inside a span of days (`from`..`to`, inclusive), or all years. */
const periodsIn = (
  ctx: QueryCtx,
  ws: Id<"workspaces">,
  unit: Unit,
  tz: number,
  span?: { from: string; to: string },
) =>
  periodsBetween(
    ctx,
    ws,
    unit,
    tz,
    span ? dayStartAt(span.from, tz) : undefined,
    span ? dayStartAt(span.to, tz) + DAY : undefined,
  );

/**
 * History: the library's changes newest first, a page at a time (as the
 * the History tab once read them, model.ts libraryHistory, but by each
 * change's own time: `recordedAt`, byRecorded), with the days the page
 * holds and how many changes each. With `from` and `to` (days,
 * inclusive), the changes made in that span (a year, a month, a week, a
 * day), on the same clock as History's periods, paged the same way.
 * Its first page also says which periods lie under it, for the tree
 * (`periods`: History's years, a year's months, a month's days; none
 * under a week or a day). `offset`: the person's minutes east of UTC, for
 * where days begin.
 *
 * Since 2026-12-03 the dashboard reads a year, a month or a week as a
 * folder (`historyFolder`) and a day's changes here; History's whole
 * timeline, and a longer span flat, are kept for tabs opened before
 * 2026-12-03 (and the agent's `changed` reads its own way).
 *
 * `day`: kept for tabs opened before 2026-12-02 (History by year, month,
 * week and day; a day is `from` = `to` now): that day's changes by when
 * each was made, read from that day on, at most HISTORY_DAY_SCAN
 * (`capped` past it). Remove it in a later release.
 */
export const history = mutation({
  args: {
    day: v.optional(v.string()),
    from: v.optional(v.string()),
    to: v.optional(v.string()),
    cursor: v.optional(v.union(v.string(), v.null())),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, { day, from, to, cursor, offset }) => {
    const ws = await requireWorkspace(ctx);
    const admin = (await viewer(ctx, ws)).role === "admin";
    const tz = Math.max(-14 * 60, Math.min(14 * 60, Math.round(offset ?? 0)));
    const span = spanOf(from, to);
    if ((from !== undefined || to !== undefined) && !span) {
      throw new ConvexError("from and to are days, YYYY-MM-DD, from first");
    }
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        if (!day) {
          const found = await byRecorded(
            c,
            ws._id,
            span ? dayStartAt(span.from, -tz) : undefined,
            span ? dayStartAt(span.to, -tz) + DAY : undefined,
          )
            .order("desc")
            .paginate({ cursor: cursor ?? null, numItems: model.LIBRARY_HISTORY_PAGE });
          const rows = await model.historyRows(c, found.page, admin);
          const unit = cursor ? undefined : unitUnder(span);
          return {
            days: daysOf(rows, tz),
            rows,
            cursor: found.isDone ? null : found.continueCursor,
            ...(unit
              ? { periods: { unit, keys: await periodsIn(c, ws._id, unit, -tz, span) } }
              : {}),
          };
        }
        const start = dayStart(day, tz);
        // A change written that day was placed here then or later (an import's, later).
        const revs = await c.db
          .query("revisions")
          .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id).gte("_creationTime", start))
          .take(HISTORY_DAY_SCAN);
        const on = revs.filter((r) => {
          const at = model.revisionAt(r);
          return at >= start && at < start + DAY;
        });
        const rows = (await model.historyRows(c, on, admin)).sort((a, b) => b.at - a.at);
        return {
          days: [{ day, count: rows.length }],
          rows,
          cursor: null,
          capped: revs.length === HISTORY_DAY_SCAN,
        };
      }),
    );
  },
});

/**
 * Which periods of History hold changes, for a branch opened in the tree:
 * `year` (none: History's years), `month` (a year's months, "YYYY"), or
 * `day` (a month's days, "YYYY-MM", from which its weeks are told). One
 * counted call, one index seek a period found (periodsBetween).
 * `offset`: the person's minutes east of UTC.
 */
/**
 * History's branches on the way down to a span (`history`, `year:2026`,
 * `month:2026-12`; a week's come with its month's), in the viewer's zone
 * (`tz`, minutes behind UTC): at most three reads, as historyPeriods does each.
 */
async function periodsOnWay(c: MutationCtx, ws: Doc<"workspaces">, way: string[], tz: number) {
  const behind = Math.max(-14 * 60, Math.min(14 * 60, Math.round(tz)));
  const asks = new Map<string, { unit: "year" | "month" | "day"; of?: string }>();
  for (const v of way) {
    if (v === "history") asks.set(v, { unit: "year" });
    else if (/^year:\d{4}$/.test(v)) asks.set(v, { unit: "month", of: v.slice(5) });
    else if (/^(month|week):\d{4}-\d{2}/.test(v)) {
      const of = v.slice(v.indexOf(":") + 1, v.indexOf(":") + 8);
      asks.set(`month:${of}`, { unit: "day", of });
    }
  }
  const out = [];
  for (const { unit, of } of [...asks.values()].slice(0, 3)) {
    const span =
      unit === "year"
        ? undefined
        : unit === "month"
          ? { from: `${of}-01-01`, to: `${of}-12-31` }
          : spanOf(`${of}-01`, `${of}-01`)
            ? { from: `${of}-01`, to: lastDay(of as string) }
            : null;
    if (span === null) continue;
    out.push({
      unit,
      of: of ?? null,
      keys: await periodsIn(c, ws._id, unit, behind, span),
      tz: behind,
    });
  }
  return out;
}

export const historyPeriods = mutation({
  args: {
    unit: v.union(v.literal("year"), v.literal("month"), v.literal("day")),
    of: v.optional(v.string()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, { unit, of, offset }) => {
    const ws = await requireWorkspace(ctx);
    const tz = -Math.max(-14 * 60, Math.min(14 * 60, Math.round(offset ?? 0)));
    const span =
      unit === "year"
        ? undefined
        : unit === "month" && of && /^\d{4}$/.test(of)
          ? { from: `${of}-01-01`, to: `${of}-12-31` }
          : unit === "day" && of && spanOf(`${of}-01`, `${of}-01`)
            ? { from: `${of}-01`, to: lastDay(of) }
            : null;
    if (span === null)
      throw new ConvexError("of is a year (YYYY) for months, a month (YYYY-MM) for days");
    return await metered(ctx, ws, (c) =>
      surfaced(async () => ({
        unit,
        of: of ?? null,
        keys: await periodsIn(c, ws._id, unit, tz, span),
      })),
    );
  },
});

/**
 * The library's map: its top folders (at most folders.ts MAP_NODES, the
 * largest) and how many links and see-alsos join each pair (at most
 * MAP_EDGES, the most first), deeper folders rolled up to their top ones.
 * Reads the top folders and the folder pairs (at most MAP_SCAN rows).
 *
 * Kept for tabs opened before 2026-12-02: the dashboard's Map view is gone
 * (each folder's "Connected to" is the graph now) and nothing calls this.
 * Remove it in a later release; `folderLinks` stays, "Connected to" reads it.
 */
export const map = mutation({
  args: {},
  handler: async (ctx) => {
    const ws = await requireWorkspace(ctx);
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        if (!ws.foldersBuilt) {
          const top = await topFromShelves(c, ws._id);
          const out = mapOf(top.folders, []);
          return {
            ...out,
            nodes: out.nodes.map((n) => ({ ...n, about: null as string | null })),
            built: false,
          };
        }
        const top = await childFolders(c, ws._id, "");
        const rows = await c.db
          .query("folderLinks")
          .withIndex("by_workspace_from_to", (q) => q.eq("workspaceId", ws._id))
          .take(MAP_SCAN);
        const out = mapOf(top.folders, rows);
        // Each with its scope note, when it has one: what a pointer resting on it reads.
        const about = new Map(top.folders.map((f) => [f.path, f.about ?? null]));
        return {
          ...out,
          nodes: out.nodes.map((n) => ({ ...n, about: about.get(n.path) ?? null })),
          capped: out.capped || rows.length === MAP_SCAN,
          built: true,
        };
      }),
    );
  },
});
