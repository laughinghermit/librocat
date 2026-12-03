/**
 * One-off data changes, each safe to run again: it does only what's left.
 *
 *   pnpm exec convex run migrations:backfillStems        (and --prod)
 *   pnpm exec convex run migrations:backfillTextBytes    (and --prod)
 *   pnpm exec convex run migrations:indexCatalog         (and --prod)
 *   pnpm exec convex run migrations:pruneUnattached      (and --prod)
 *   pnpm exec convex run migrations:indexPaths           (and --prod)
 *   pnpm exec convex run migrations:dropSearchText       (and --prod)
 *   pnpm exec convex run migrations:indexSourceTitles    (and --prod)
 *   pnpm exec convex run migrations:backfillShelves      (and --prod)
 *   pnpm exec convex run migrations:countSourceKinds     (and --prod)
 *   pnpm exec convex run migrations:backfillFolders      (and --prod)
 *   pnpm exec convex run migrations:backfillRecordedAt   (and --prod)
 *   pnpm exec convex run migrations:backfillTitleKeys    (and --prod)
 *
 * ./librocat runs them after every deploy (packages/cli/src/start.ts).
 */

import { normalType } from "@librocat/core/library";
import { titleKey } from "@librocat/core/order";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import {
  bodyOf,
  catalogStemOf,
  countSourceKind,
  facetsOf,
  getByCid,
  reindexConcept,
  searchFieldsOf,
  titleStemOf,
} from "./model";

/**
 * The stemmed search fields (model.ts search) for rows written before search
 * read them: bodies first, then concepts, 200 rows a run, each run scheduling
 * the next.
 */
export const backfillStems = internalMutation({
  args: {
    table: v.optional(v.union(v.literal("bodies"), v.literal("concepts"))),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { table = "bodies", cursor }) => {
    let filled = 0;
    let next: { table: "bodies" | "concepts"; cursor: string | null } | null = null;
    if (table === "bodies") {
      const page = await ctx.db.query("bodies").paginate({ cursor: cursor ?? null, numItems: 200 });
      for (const b of page.page) {
        if (b.searchStem !== undefined) continue;
        const doc = await getByCid(ctx, b.workspaceId, b.cid);
        await ctx.db.patch(
          b._id,
          searchFieldsOf({
            title: doc?.title,
            description: doc?.description,
            tags: doc?.tags ?? [],
            body: b.body,
          }),
        );
        filled += 1;
      }
      next = page.isDone
        ? { table: "concepts", cursor: null }
        : { table, cursor: page.continueCursor };
    } else {
      const page = await ctx.db
        .query("concepts")
        .paginate({ cursor: cursor ?? null, numItems: 200 });
      for (const d of page.page) {
        if (d.catalogStem !== undefined) continue;
        await ctx.db.patch(d._id, { catalogStem: catalogStemOf(d) });
        filled += 1;
      }
      next = page.isDone ? null : { table, cursor: page.continueCursor };
    }
    if (next) await ctx.scheduler.runAfter(0, internal.migrations.backfillStems, next);
    console.log(JSON.stringify({ backfillStems: { table, filled, more: next !== null } }));
    return { table, filled, more: next !== null };
  },
});

/**
 * Each library's text bytes (TEXT_BYTES in model.ts), for libraries from
 * before they were counted: the sum of its sources' text. 20 libraries a run,
 * each run scheduling the next.
 */
export const backfillTextBytes = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db
      .query("workspaces")
      .paginate({ cursor: cursor ?? null, numItems: 20 });
    let filled = 0;
    for (const ws of page.page) {
      if (ws.textBytes !== undefined) continue;
      let textBytes = 0;
      for await (const src of ctx.db
        .query("sources")
        .withIndex("by_workspace_sid", (q) => q.eq("workspaceId", ws._id))) {
        textBytes += src.bytes;
      }
      await ctx.db.patch(ws._id, { textBytes });
      filled += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.backfillTextBytes, {
        cursor: page.continueCursor,
      });
    }
    return { filled, more: !page.isDone };
  },
});

/**
 * File every concept in the catalog index (model.ts reindexConcept): its
 * facets and the library's counts, for concepts from before the index. 200
 * concepts a run, each run scheduling the next; a concept already filed is
 * left as it is.
 */
export const indexCatalog = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("concepts").paginate({ cursor: cursor ?? null, numItems: 200 });
    let filed = 0;
    for (const d of page.page) {
      const filedAlready = await ctx.db
        .query("facets")
        .withIndex("by_cid", (q) => q.eq("workspaceId", d.workspaceId).eq("cid", d.cid))
        .first();
      if (!filedAlready) {
        // Its folder pairs are counted by backfillFolders, not here.
        await reindexConcept(ctx, d.workspaceId, null, d, { folderLinks: false });
        filed += 1;
      }
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.indexCatalog, {
        cursor: page.continueCursor,
      });
    }
    return { filed, more: !page.isDone };
  },
});

/**
 * Stored files nothing holds, however old (the daily run looks at those one
 * to three days old): sources.ts pruneUnattached, from the first file.
 */
export const pruneUnattached = internalMutation({
  args: {},
  handler: async (ctx) => {
    await ctx.scheduler.runAfter(0, internal.sources.pruneUnattached, { from: 0 });
  },
});

/**
 * File each concept's code paths in the catalog index (model.ts facetsOf,
 * kind `path`), so `files_changed` looks them up: 200 concepts a run, each run
 * scheduling the next. A concept never filed is indexCatalog's.
 */
export const indexPaths = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("concepts").paginate({ cursor: cursor ?? null, numItems: 200 });
    let filed = 0;
    for (const d of page.page) {
      const rows = await ctx.db
        .query("facets")
        .withIndex("by_cid", (q) => q.eq("workspaceId", d.workspaceId).eq("cid", d.cid))
        .collect();
      if (rows.length === 0) continue;
      const have = new Set(rows.filter((r) => r.kind === "path").map((r) => r.value));
      for (const f of facetsOf(d)) {
        if (f.kind !== "path" || have.has(f.value)) continue;
        await ctx.db.insert("facets", { workspaceId: d.workspaceId, cid: d.cid, ...f });
        filed += 1;
      }
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.indexPaths, {
        cursor: page.continueCursor,
      });
    }
    return { filed };
  },
});

/** Clear the unstemmed copy of each body's text, which search never read: 200 a run. */
export const dropSearchText = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("bodies").paginate({ cursor: cursor ?? null, numItems: 200 });
    let cleared = 0;
    for (const b of page.page) {
      if (b.searchText === undefined) continue;
      await ctx.db.patch(b._id, { searchText: undefined });
      cleared += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.dropSearchText, {
        cursor: page.continueCursor,
      });
    }
    return { cleared };
  },
});

/**
 * Each kept source's stemmed title (model.ts titleStemOf), which search finds
 * a source by (sources.ts sourceHits), for sources from before it: 200 a
 * run, each run scheduling the next. A source whose title is already filed
 * is left as it is.
 */
export const indexSourceTitles = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("sources").paginate({ cursor: cursor ?? null, numItems: 200 });
    let filled = 0;
    for (const src of page.page) {
      const titleStem = titleStemOf(src.title);
      if (src.titleStem === titleStem) continue;
      await ctx.db.patch(src._id, { titleStem });
      filled += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.indexSourceTitles, {
        cursor: page.continueCursor,
      });
    }
    console.log(JSON.stringify({ indexSourceTitles: { filled, more: !page.isDone } }));
    return { filled, more: !page.isDone };
  },
});

/**
 * Two types (2026-10-23): a concept is a Note or a Decision (core
 * library.ts normalType). Each concept filed under another type (Runbook,
 * Reference, Concept, Code File) is refiled as a Note: its row, its body,
 * and its type facet and counts. 200 concepts a run, each run scheduling
 * the next. Revisions keep the type they were written with.
 */
export const noteTypes = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("concepts").paginate({ cursor: cursor ?? null, numItems: 200 });
    let refiled = 0;
    for (const d of page.page) {
      const type = normalType(d.type);
      if (type === d.type) continue;
      await ctx.db.patch(d._id, { type });
      const body = await bodyOf(ctx, d.workspaceId, d.cid);
      if (body) await ctx.db.patch(body._id, { type });
      await reindexConcept(ctx, d.workspaceId, d, { ...d, type });
      refiled += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.noteTypes, {
        cursor: page.continueCursor,
      });
    }
    return { refiled, more: !page.isDone };
  },
});

/**
 * Libro, never Jev, in what people read (2026-10-23): a proposal's reason
 * that says "(Jev, 91% sure)" says "(Libro is 91% sure)". 200 proposals a
 * run, each run scheduling the next.
 */
export const libroSays = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db
      .query("proposals")
      .paginate({ cursor: cursor ?? null, numItems: 200 });
    let rewritten = 0;
    for (const p of page.page) {
      const reason = p.reason.replace(/\(Jev, (\d+)% sure\)/g, "(Libro is $1% sure)");
      if (reason === p.reason) continue;
      await ctx.db.patch(p._id, { reason });
      rewritten += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.libroSays, {
        cursor: page.continueCursor,
      });
    }
    return { rewritten, more: !page.isDone };
  },
});

/**
 * The shelves table (shelves.ts) for every library: each library with
 * concepts and no shelf rows yet is counted (`rebuildShelves`, scheduled
 * one a library); `force: true` counts every library again. 50 libraries a
 * run, each run scheduling the next. Safe to run again: a counted library
 * is left as it is unless forced, and a rebuild only makes the rows match.
 */
export const backfillShelves = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())), force: v.optional(v.boolean()) },
  handler: async (ctx, { cursor, force }) => {
    const page = await ctx.db
      .query("workspaces")
      .paginate({ cursor: cursor ?? null, numItems: 50 });
    let scheduled = 0;
    for (const ws of page.page) {
      if (!force) {
        if (ws.conceptCount === 0) continue;
        const counted = await ctx.db
          .query("shelves")
          .withIndex("by_workspace_shelf", (q) => q.eq("workspaceId", ws._id))
          .first();
        if (counted) continue;
      }
      await ctx.scheduler.runAfter(0, internal.shelves.rebuildShelves, { workspaceId: ws._id });
      scheduled += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.backfillShelves, {
        cursor: page.continueCursor,
        force,
      });
    }
    console.log(JSON.stringify({ backfillShelves: { scheduled, more: !page.isDone } }));
    return { scheduled, more: !page.isDone };
  },
});

/**
 * The Files tab's counts by kind (`source_kind` in facetCounts, model.ts
 * countSourceKind) for libraries that kept sources before the count: each
 * library with sources not yet marked counted is counted again from its
 * sources, 500 a run, then marked.
 */
export const countSourceKinds = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db
      .query("workspaces")
      .paginate({ cursor: cursor ?? null, numItems: 50 });
    let scheduled = 0;
    for (const ws of page.page) {
      if ((ws.sourceCount ?? 0) === 0 || ws.sourceKindsCounted) continue;
      await ctx.scheduler.runAfter(0, internal.migrations.countSourceKindsOf, {
        workspaceId: ws._id,
        cursor: null,
      });
      scheduled += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.countSourceKinds, {
        cursor: page.continueCursor,
      });
    }
    console.log(JSON.stringify({ countSourceKinds: { scheduled, more: !page.isDone } }));
    return { scheduled, more: !page.isDone };
  },
});

/** One library's sources by kind, a page at a time (countSourceKinds). */
export const countSourceKindsOf = internalMutation({
  args: { workspaceId: v.id("workspaces"), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { workspaceId, cursor }) => {
    if (cursor === null) {
      // From zero: what writes counted since the deploy is counted again below.
      const old = await ctx.db
        .query("facetCounts")
        .withIndex("by_kind_count", (q) =>
          q.eq("workspaceId", workspaceId).eq("kind", "source_kind"),
        )
        .take(500);
      for (const r of old) await ctx.db.delete(r._id);
    }
    const page = await ctx.db
      .query("sources")
      .withIndex("by_workspace_sid", (q) => q.eq("workspaceId", workspaceId))
      .paginate({ cursor, numItems: 500 });
    const tally = new Map<string, number>();
    for (const s of page.page) tally.set(s.kind, (tally.get(s.kind) ?? 0) + 1);
    for (const [kind, n] of tally) await countSourceKind(ctx, workspaceId, kind, n);
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.countSourceKindsOf, {
        workspaceId,
        cursor: page.continueCursor,
      });
    } else {
      await ctx.db.patch(workspaceId, { sourceKindsCounted: true });
    }
    return { counted: page.page.length, more: !page.isDone };
  },
});

/**
 * The folders at every depth (folders.ts) for every library: each library
 * not yet `foldersBuilt` is built (`rebuildFolders`, scheduled one a
 * library): its concepts given their `dir`, its folders and folder links
 * counted; an empty one is only marked. `force: true` builds every library
 * again. 50 libraries a run, each run scheduling the next. Safe to run
 * again. Until a library is built, the explorer reads its folders from the
 * concepts' ids (explorer.ts), so nothing is missing meanwhile.
 */
export const backfillFolders = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())), force: v.optional(v.boolean()) },
  handler: async (ctx, { cursor, force }) => {
    const page = await ctx.db
      .query("workspaces")
      .paginate({ cursor: cursor ?? null, numItems: 50 });
    let scheduled = 0;
    for (const ws of page.page) {
      if (ws.foldersBuilt && !force) continue;
      if (ws.conceptCount === 0 && !force) {
        await ctx.db.patch(ws._id, { foldersBuilt: true });
        continue;
      }
      await ctx.scheduler.runAfter(0, internal.folders.rebuildFolders, { workspaceId: ws._id });
      scheduled += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.backfillFolders, {
        cursor: page.continueCursor,
        force,
      });
    }
    console.log(JSON.stringify({ backfillFolders: { scheduled, more: !page.isDone } }));
    return { scheduled, more: !page.isDone };
  },
});

/**
 * Every revision's own time (`recordedAt`) for those written before every
 * revision carried it (2026-12-02): its `_creationTime`, when it was
 * written. History finds its years, months, weeks and days, and narrows to
 * a span, on that one clock (schema by_workspace_recorded); until this has
 * run, a revision without it is missing from History. 500 a run, each run
 * scheduling the next.
 */
export const backfillRecordedAt = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db
      .query("revisions")
      .paginate({ cursor: cursor ?? null, numItems: 500 });
    let filled = 0;
    for (const r of page.page) {
      if (r.recordedAt !== undefined) continue;
      await ctx.db.patch(r._id, { recordedAt: r._creationTime });
      filled += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.backfillRecordedAt, {
        cursor: page.continueCursor,
      });
    }
    console.log(JSON.stringify({ backfillRecordedAt: { filled, more: !page.isDone } }));
    return { filled, more: !page.isDone };
  },
});

/**
 * Each concept's and kept file's name sort key (@librocat/core/order
 * titleKey), for rows written before 2026-12-03: until this has run, a
 * row without one sorts first in its folder or kind. Concepts first, then
 * sources, 500 a run, each run scheduling the next.
 */
export const backfillTitleKeys = internalMutation({
  args: {
    table: v.optional(v.union(v.literal("concepts"), v.literal("sources"))),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { table = "concepts", cursor }) => {
    let filled = 0;
    let isDone: boolean;
    let next: string;
    if (table === "concepts") {
      const page = await ctx.db
        .query("concepts")
        .paginate({ cursor: cursor ?? null, numItems: 500 });
      for (const c of page.page) {
        const key = titleKey(c.title ?? c.cid);
        if (c.titleKey === key) continue;
        await ctx.db.patch(c._id, { titleKey: key });
        filled += 1;
      }
      ({ isDone, continueCursor: next } = page);
    } else {
      const page = await ctx.db
        .query("sources")
        .paginate({ cursor: cursor ?? null, numItems: 500 });
      for (const s of page.page) {
        const key = titleKey(s.title);
        if (s.titleKey === key) continue;
        await ctx.db.patch(s._id, { titleKey: key });
        filled += 1;
      }
      ({ isDone, continueCursor: next } = page);
    }
    const more = !isDone || table === "concepts";
    if (!isDone) {
      await ctx.scheduler.runAfter(0, internal.migrations.backfillTitleKeys, {
        table,
        cursor: next,
      });
    } else if (table === "concepts") {
      await ctx.scheduler.runAfter(0, internal.migrations.backfillTitleKeys, {
        table: "sources",
        cursor: null,
      });
    }
    console.log(JSON.stringify({ backfillTitleKeys: { table, filled, more } }));
    return { table, filled, more };
  },
});
