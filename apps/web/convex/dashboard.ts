/**
 * The dashboard's pages that read a library, one counted call a page
 * (metered.ts): Home and a concept's page. A session calling Convex
 * directly counts the same as the dashboard does. The small reads (who you
 * are, your libraries, the team) stay queries, so Billing always opens.
 */

import { THESAURUS_ID } from "@librocat/core/library";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  type MutationCtx,
  mutation,
  type QueryCtx,
} from "./_generated/server";
import { appLabel } from "./apps";
import { type AskResult, prepareAsk, runAsk } from "./ask";
import { returnedTo } from "./changes";
import { surfaced } from "./errors";
import { linker } from "./files";
import { dirOf } from "./folders";
import { pinnedNeedsOf } from "./home";
import { openShelf } from "./libro";
import { roleIn } from "./membership";
import { metered } from "./metered";
import * as model from "./model";
import { notesForAgent, notesOut, openNotes } from "./notes";
import { nameOf, peopleOf } from "./people";
import { questionsSince, summarize } from "./reference";
import { routeOf } from "./routing";
import { shelvesOf } from "./shelves";
import { describe, LIST_SOURCES, newestSources, roomBytes } from "./sources";
import { authUserId, requireWorkspace, requireWritableWorkspace } from "./workspaces";

const DAY = 86_400_000;
/** The most questions, and sources, the Library's Needs you lists as needing an agent (it pages them). */
const NEEDS = 50;
/** The newest sources Home looks through for ones no concept cites. */
const WAITING_SCAN = 50;
/** How long the week's questions, added up (questionWeeks), stand for them while none is newer. */
const WEEK_FRESH = 60 * 60_000;

/** The concepts a review item names: a tag pair names none, and only some kinds have a second. */
export function conceptsNamed(p: {
  kind: string;
  subject: string;
  target: string | null;
}): string[] {
  if (p.kind === "synonym") return [];
  const second = p.target && ["merge", "supersede", "deprecate"].includes(p.kind);
  return second && p.target ? [p.subject, p.target] : [p.subject];
}

/** What the dashboard reads of a week's questions (reference.ts summarize). */
type Week = Pick<ReturnType<typeof summarize>, "asked" | "found_nothing" | "unanswered">;

/** "Answered this week": the questions that found something, of all asked, as Libro's report counts them. Pure. */
export function answeredOf(week: Week) {
  return { asked: week.asked, answered: week.asked - week.found_nothing };
}

/** Shown unless dismissed since it last happened (asked again, or the source changed). Pure. */
export const undismissed = (at: number, dismissedAt: number | undefined) =>
  dismissedAt === undefined || at > dismissedAt;

/** The week's questions with no answer yet, as Libro's report lists them, less the dismissed. Pure. */
export function gapsOf(week: Week, dismissed: Map<string, number>, max = NEEDS) {
  return week.unanswered
    .filter((g) => undismissed(g.last_asked, dismissed.get(g.key)))
    .slice(0, max)
    .map(({ key, text, count, last_asked }) => ({ key, text, count, at: last_asked }));
}

/** When each of `keys` was dismissed, if it was: one indexed lookup a key. */
async function dismissals(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  kind: "question" | "source",
  keys: string[],
) {
  const out = new Map<string, number>();
  for (const key of keys) {
    const d = await ctx.db
      .query("dismissedGaps")
      .withIndex("by_workspace_kind_key", (q) =>
        q.eq("workspaceId", ws._id).eq("kind", kind).eq("key", key),
      )
      .first();
    if (d) out.set(key, d.at);
  }
  return out;
}

/**
 * This week's questions, added up as Libro's report does (reference.ts
 * summarize), kept in questionWeeks: a look reads that row and the newest
 * question, and reads the week again (up to 1,000 questions) only when a
 * question is newer than the row, or the row is WEEK_FRESH old (the week
 * moves on). What it keeps comes from each question's words and hits, which
 * never change once asked, so nothing else can make it stale.
 */
async function weekOf(ctx: MutationCtx, ws: Doc<"workspaces">, now: number): Promise<Week> {
  const latest = await ctx.db
    .query("questions")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .order("desc")
    .first();
  const newest = latest?._creationTime ?? 0;
  const kept = await ctx.db
    .query("questionWeeks")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .unique();
  if (kept && kept.newest === newest && now - kept.at < WEEK_FRESH) return kept;
  const { asked, found_nothing, unanswered } = summarize(
    await questionsSince(ctx, ws._id, now - 7 * DAY),
    20,
  );
  const week = { at: now, newest, asked, found_nothing, unanswered };
  if (kept) await ctx.db.patch(kept._id, week);
  else await ctx.db.insert("questionWeeks", { workspaceId: ws._id, ...week });
  return week;
}

/**
 * What agents asked this week, with the same read and selection as Libro's
 * report (reference.ts summarize): how many found something, and the ones
 * with no answer yet.
 */
export async function questionsOf(ctx: MutationCtx, ws: Doc<"workspaces">, now: number) {
  const week = await weekOf(ctx, ws, now);
  const dismissed = await dismissals(
    ctx,
    ws,
    "question",
    week.unanswered.map((g) => g.key),
  );
  return { ...answeredOf(week), gaps: gapsOf(week, dismissed) };
}

/**
 * Files waiting for an agent: sources added in the last 30 days that no
 * concept cites (model.isCited), newest first, less the dismissed. Looks
 * through the newest WAITING_SCAN at most.
 */
export async function waitingOf(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  now: number,
  newest?: Doc<"sources">[],
) {
  const since = now - 30 * DAY;
  // The Library's newest sources hold these (the same order, and more of
  // them), so it passes them instead of a second read.
  const recent = newest
    ? newest.filter((s) => s.updatedAt >= since).slice(0, WAITING_SCAN)
    : await ctx.db
        .query("sources")
        .withIndex("by_workspace_updated", (q) =>
          q.eq("workspaceId", ws._id).gte("updatedAt", since),
        )
        .order("desc")
        .take(WAITING_SCAN);
  const ready = recent.filter(
    (s) => s._creationTime >= since && s.status !== "processing" && s.status !== "failed",
  );
  const dismissed = await dismissals(
    ctx,
    ws,
    "source",
    ready.map((s) => s.sid),
  );
  const out: { id: string; title: string; at: number }[] = [];
  for (const s of ready) {
    if (out.length === NEEDS) break;
    if (!undismissed(s.updatedAt, dismissed.get(s.sid))) continue;
    if (!(await model.isCited(ctx, ws._id, s))) {
      out.push({ id: s.sid, title: s.title, at: s.updatedAt });
    }
  }
  return out;
}

/**
 * Stop showing a question or a source on Home until it is asked again or the
 * source changes. Any member may: it changes nothing in the library.
 */
export const dismissGap = mutation({
  args: { kind: v.union(v.literal("question"), v.literal("source")), key: v.string() },
  returns: v.null(),
  handler: async (ctx, { kind, key }) => {
    const ws = await requireWritableWorkspace(ctx);
    if (!key || key.length > 300) throw new ConvexError("not a question or a source");
    const at = Date.now();
    const had = await ctx.db
      .query("dismissedGaps")
      .withIndex("by_workspace_kind_key", (q) =>
        q.eq("workspaceId", ws._id).eq("kind", kind).eq("key", key),
      )
      .first();
    if (had) await ctx.db.patch(had._id, { at });
    else await ctx.db.insert("dismissedGaps", { workspaceId: ws._id, kind, key, at });
    return null;
  },
});

type Shelf = Awaited<ReturnType<typeof openShelf>>;

/**
 * Each shelf's count of items waiting for the person (route `person`), for
 * a badge on Concepts' shelves: from the open shelf already read, keyed by
 * the concept's shelf ("" for none). Pure.
 */
export function shelfNeeds(shelf: { shelf: string | null; route: string }[]) {
  const out: Record<string, number> = {};
  for (const item of shelf) {
    if (item.route !== "person" || item.shelf === null) continue;
    out[item.shelf] = (out[item.shelf] ?? 0) + 1;
  }
  return out;
}

/**
 * What Libro's routing leaves to whom (status `libro`): items for an agent
 * (the open shelf's, this week's questions with no answer, the files no
 * concept cites), items ready for the person, and what agents did this week.
 */
export async function libroCounts(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  shelf?: Shelf,
  /** The caller: their own change requests back with their agent (sent back, out of date) count too. */
  userId?: string,
) {
  const open = shelf ?? (await openShelf(ctx, ws._id, { all: true }));
  const now = Date.now();
  const work = await agentWork(ctx, ws, open, userId, now);
  const done = await ctx.db
    .query("proposals")
    .withIndex("by_workspace_done", (q) => q.eq("workspaceId", ws._id).gte("doneAt", now - 7 * DAY))
    .take(model.OPEN_COUNTED);
  return {
    for_agents: work.count,
    for_person: open.filter((p) => routeOf(p) === "person").length,
    done_this_week: done.length,
    // People's notes for agents, in their words (notes.ts): each is one of `for_agents`.
    ...(work.notes.length > 0
      ? { notes: notesForAgent(await notesOut(ctx, ws._id, work.notes)) }
      : {}),
  };
}

/**
 * What waits for an agent (libroCounts' `for_agents`, the explorer's Needs
 * you): the open shelf's items for one, this week's questions with no
 * answer, the files no concept cites, and the caller's own requests back
 * with their agent; each listed, and how many in all.
 */
export async function agentWork(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  open: Shelf,
  userId: string | undefined,
  now = Date.now(),
) {
  const { gaps } = await questionsOf(ctx, ws, now);
  const files = await waitingOf(ctx, ws, now);
  const returned = userId ? await returnedTo(ctx, ws._id, userId) : 0;
  // People's notes for agents ("Request a change", notes.ts), at most NOTES_OPEN.
  const notes = await openNotes(ctx, ws._id);
  return {
    gaps,
    files,
    returned,
    notes,
    count:
      open.filter((p) => p.route === "agent").length +
      gaps.length +
      files.length +
      returned +
      notes.length,
  };
}
type Counts = Awaited<ReturnType<typeof model.statusOf>>;

/**
 * The library's counts, its review shelf, this week's questions, and the
 * files waiting. The Library passes what it has read already (the shelf,
 * the counts, the newest sources), so each is read once.
 */
async function overviewOf(
  c: MutationCtx,
  ws: Doc<"workspaces">,
  read: { shelf?: Shelf; status?: Counts; newest?: Doc<"sources">[] } = {},
) {
  const shelf = read.shelf ?? (await openShelf(c, ws._id));
  const now = Date.now();
  return {
    status: read.status ?? (await model.statusOf(c, ws, shelf.length)),
    shelf,
    titles: await model.titlesOf(c, ws._id, shelf.flatMap(conceptsNamed), new Map()),
    questions: await questionsOf(c, ws, now),
    waiting: await waitingOf(c, ws, now, read.newest),
  };
}

/** What needs the person, with the library's counts (the Library returns it too). */
export const overview = mutation({
  args: {},
  handler: async (ctx) => {
    const ws = await requireWorkspace(ctx);
    return await metered(ctx, ws, (c) => surfaced(() => overviewOf(c, ws)));
  },
});

/**
 * The Library in one counted call: a page of concepts (searched, or listed by
 * Convex's cursor) through its filters, what each filter offers (types and
 * tags with their counts, the newest files), how much the files use, its
 * counts, and, when asked (`review`), what needs the person.
 */
export const library = mutation({
  args: {
    query: v.optional(v.string()),
    type: v.optional(v.string()),
    tag: v.optional(v.string()),
    shelf: v.optional(v.string()),
    cursor: v.union(v.string(), v.null()),
    /**
     * Also what needs the person (the Library's Needs you tab, and its
     * count on the tab) and, for an empty library, whether an agent is
     * connected yet: the Library's three tabs, in this one call.
     */
    review: v.optional(v.boolean()),
    /**
     * Kept for tabs opened before 2026-12-01, whose site still sends it:
     * the old Library's pinned Needs you. Remove after 2026-12-15.
     */
    needs: v.optional(v.boolean()),
    /**
     * The concepts and files by when each last changed or came in, newest
     * or oldest first (the Library's sort). None: concepts by id (A–Z).
     */
    order: v.optional(v.union(v.literal("newest"), v.literal("oldest"))),
    /**
     * Only concepts written by this author: an agent's name, `human:<userId>`
     * (a `people` entry's `author`), a member's email, or "me".
     */
    author: v.optional(v.string()),
    /**
     * Only concepts that last changed from `since` (ms, included) to `until`
     * (ms, not included): the Date filter, a range on when each changed. A
     * dated list with no `order` comes newest first.
     */
    since: v.optional(v.number()),
    until: v.optional(v.number()),
    /**
     * The library's shelves instead of a page of concepts (the Library's
     * Shelves view): `shelves` holds them, newest first, and `concepts` is
     * empty unless `query` searches. Read from the shelves table: as many
     * rows as shelves, never the concepts. A library with one shelf or none
     * has nothing to browse by: its page of concepts comes as ever, so the
     * Library opens on them in this one call.
     */
    shelves: v.optional(v.boolean()),
    /**
     * Also `people`: who can be an author here, for the Who filter (the
     * library's members and its connected agents, a few rows).
     */
    people: v.optional(v.boolean()),
    /**
     * "all": Needs you with every kind, the newer ones too (related,
     * shelve), each item with its route, group, shelf, and whether Libro is
     * sure, and `shelf_needs`. Without it, as tabs from before them read it.
     */
    kinds: v.optional(v.literal("all")),
  },
  handler: async (
    ctx,
    { query, cursor, review, needs, shelves: wantShelves, people: wantPeople, kinds, ...rest },
  ) => {
    const ws = await requireWorkspace(ctx);
    const me = (await authUserId(ctx)) ?? undefined;
    const dated = rest.since !== undefined || rest.until !== undefined;
    const order = rest.order ?? (dated ? "newest" : undefined);
    const { order: _, ...filters } = rest;
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        let page: { concepts: Concept[]; cursor: string | null };
        // The Shelves view's list, read only when asked (shelves.ts).
        const shelves = wantShelves ? await shelvesOf(c, ws._id) : null;
        if (shelves && shelves.shelves.length > 1 && !query?.trim()) {
          page = { concepts: [], cursor: null };
        } else if (query?.trim()) {
          // As many as a search returns: the Library pages through them.
          const found: Concept[] = await model.search(c, ws._id, {
            query,
            ...filters,
            me,
            limit: model.SEARCH_MAX,
          });
          page = { concepts: found, cursor: null };
        } else {
          page = order
            ? await model.recentPage(c, ws._id, { ...filters, me, cursor, order })
            : await model.listPage(c, ws._id, { ...filters, me, cursor });
        }
        // Each thing read once: the shelf gives the counts its size, the
        // counts give the filters their options, and the newest sources are
        // both the Files and where Needs you looks for files waiting.
        const shelf = review ? await openShelf(c, ws._id, { all: kinds === "all" }) : undefined;
        const status = await model.statusOf(c, ws, shelf?.length);
        const newest = await newestSources(c, ws, LIST_SOURCES);
        // Files oldest first are a read of their own, only when asked.
        const files = order === "oldest" ? await newestSources(c, ws, LIST_SOURCES, true) : newest;
        const empty = status.concepts - (status.by_type.Thesaurus ?? 0) === 0;
        // Who added a file, as a concept's authors are kept: the person it was
        // added for and the agent that added it, when the file says.
        const addedBy = (s: Doc<"sources">) => [
          ...(s.userId ? [`human:${s.userId}`] : []),
          ...(s.client ? [s.client] : []),
        ];
        // One read of the people this page names, its concepts' and its files'.
        const who = await whoOf(c, [
          ...page.concepts,
          ...files.map((s) => ({ authors: addedBy(s) })),
        ]);
        return {
          ...page,
          // The thesaurus is librocat's own (Libro keeps it): not a row of the list.
          // Each row says who wrote it ("Maya, Claude Code"), never its author keys.
          // Its folder too ("" at the root), for the explorer's search (folders.ts).
          concepts: page.concepts
            .filter((c) => c.id !== THESAURUS_ID)
            .map(({ authors, ...c }) => ({
              ...c,
              dir: dirOf(c.id),
              by: authors ? who(authors) : null,
            })),
          // An empty library's first step: connect an agent, until one is.
          // With every kind (`kinds`), always: Needs you says whether an
          // agent is there to pick up what waits for one.
          agentConnected:
            ((review || needs) && empty) || (review && kinds === "all")
              ? (await c.db
                  .query("agents")
                  .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
                  .first()) !== null
              : null,
          // Kept for tabs opened before 2026-12-01 (`needs` above).
          ...(needs ? { needs: await pinnedNeedsOf(c, ws) } : {}),
          // A search that filled its limit has more past it: the Library says so.
          capped: query?.trim() ? page.concepts.length >= model.SEARCH_MAX : false,
          types: status.by_type,
          tags: status.by_tag,
          // Each file with who added it ("Maya, Claude Code"), when known.
          sources: files.map((s) => ({ ...describe(s), by: who(addedBy(s)) })),
          // Of the library's room: on a Team, less what its other libraries keep.
          ...(await roomBytes(c, ws)),
          maxFileBytes: model.SELF_HOST ? null : model.maxFileBytes(ws.plan),
          canSaveLinks: model.paidFeatures(ws.plan),
          // The numbers over the list: a few counted rows.
          status,
          // Needs you, read only when asked.
          review: shelf ? await overviewOf(c, ws, { shelf, status, newest }) : null,
          // Each shelf's items waiting for the person (Concepts' shelf badges).
          ...(shelf && kinds === "all" ? { shelf_needs: shelfNeeds(shelf) } : {}),
          // The files by kind, all of them (a few counted rows): the Files tab's groups.
          source_counts: await model.topCounts(c, ws._id, "source_kind", 50),
          shelves,
          // The Who filter's choices, read only when asked.
          people: wantPeople ? await authorsHere(c, ws) : null,
        };
      }),
    );
  },
});

/**
 * Who can be an author in this library, for the Who filter: its members
 * (`author` is `human:<userId>`, `name` the name they gave) and the agents
 * connected to it (`author` its name, `name` the app's). A few rows each.
 */
export async function authorsHere(ctx: QueryCtx, ws: Doc<"workspaces">) {
  const members = await ctx.db
    .query("members")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .take(PEOPLE_MAX);
  const people = await peopleOf(
    ctx,
    members.map((m) => m.userId),
  );
  const agents = await ctx.db
    .query("agents")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .take(PEOPLE_MAX);
  const names = [...new Set(agents.map((a) => a.name.trim()).filter(Boolean))];
  return [
    ...members.map((m) => ({
      author: `human:${m.userId}`,
      name: nameOf(people.get(m.userId)),
      kind: "person" as const,
    })),
    ...names.map((n) => ({ author: n, name: appLabel(n), kind: "agent" as const })),
  ];
}

/** The most members, and agents, the Who filter lists. */
const PEOPLE_MAX = 200;

type Concept = Awaited<ReturnType<typeof model.listPage>>["concepts"][number] & {
  snippet?: string;
  /** When it last changed, in a list sorted by it (model.recentPage). */
  updated_at?: number;
  /** Who wrote it, as actor keys (model.recentPage): turned into words, then dropped. */
  authors?: string[];
};

/**
 * Who wrote a concept, in words, from its authors' keys: its first person
 * by the name they gave (else their email) and its first agent by its app
 * ("Maya, Claude Code"); Libro for a concept only Libro wrote; null when
 * nothing says. One read of the people the page names, however many rows.
 */
export async function whoOf(ctx: QueryCtx, rows: { authors?: string[] }[]) {
  const ids = rows.flatMap((r) =>
    (r.authors ?? []).filter((k) => k.startsWith("human:")).map((k) => k.slice(6)),
  );
  const people = await peopleOf(ctx, ids);
  return (keys: string[]) => {
    const human = keys.find((k) => k.startsWith("human:"));
    const person = human ? people.get(human.slice(6)) : undefined;
    const agent = keys.find((k) => !/^(human|process):/.test(k) && k !== "agent");
    return whoLine(person ? nameOf(person) : null, agent ? appLabel(agent) : null, keys);
  };
}

/** "Maya, Claude Code", either alone, "Libro" for Libro's own, or null. Pure. */
export function whoLine(person: string | null, agent: string | null, keys: string[]) {
  if (person && agent) return `${person}, ${agent}`;
  if (person || agent) return person ?? agent;
  return keys.some((k) => k.startsWith("process:")) ? "Libro" : null;
}

/**
 * A concept's page: the concept, its links both ways, its history (each
 * revision with its person), one revision, the open proposals about it, and
 * a download link for each of its sources that keeps a file (at most 20).
 */
export const concept = mutation({
  args: { id: v.string(), revision: v.optional(v.string()) },
  handler: async (ctx, { id, revision }) => {
    const ws = await requireWorkspace(ctx);
    const me = await authUserId(ctx);
    // While the library approves changes, only those who approve decide (libro.ts decideProposal).
    const role = me !== null ? await roleIn(ctx, ws, me) : null;
    const admin = role === "admin";
    const decides = !ws.approvals || admin || (role === "editor" && ws.editorApprovals === true);
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        const concept = await model.getConcept(c, ws._id, id);
        if (!concept) {
          return {
            decides,
            concept: null,
            graph: null,
            history: null,
            revision: null,
            proposals: [],
            titles: {},
            downloads: {} as Record<string, string>,
          };
        }
        // Every kind, as the explorer's dots count them (explorer.ts needsHere): a dotted concept says what waits.
        const proposals = (await openShelf(c, ws._id, { all: true })).filter(
          (p) =>
            p.kind !== "synonym" &&
            (p.subject === id || p.target === id || (p.subjects?.includes(id) ?? false)),
        );
        return {
          decides,
          concept,
          graph: await model.graphOf(c, ws._id, id, 1),
          history: await model.history(c, ws._id, id, { admin }),
          // A revision that isn't there shows the page without it: it and the one before, compared.
          revision:
            revision === undefined
              ? null
              : await model.revisionView(c, ws._id, id, revision, admin),
          proposals,
          titles: await model.titlesOf(c, ws._id, proposals.flatMap(conceptsNamed), new Map()),
          downloads: await downloadsOf(c, ws, concept.stored_sources),
        };
      }),
    );
  },
});

/** Whether the signed-in person is an Admin of `ws`: who may read members' emails (home.ts teamForAgent). */
async function isAdmin(ctx: QueryCtx, ws: Doc<"workspaces">) {
  const me = await authUserId(ctx);
  return me !== null && (await roleIn(ctx, ws, me)) === "admin";
}

/**
 * One revision of a concept, opened in its History or the Library's: who
 * and when, and what it changed from the one before (two snapshots read).
 * Null when either is gone. The site no longer calls it (a change in History
 * opens the concept as that version left it, dashboard.concept `revision`):
 * kept for tabs opened before 2026-12-03; remove it in a later release.
 */
export const revision = mutation({
  args: { id: v.string(), revision: v.string() },
  handler: async (ctx, { id, revision }) => {
    const ws = await requireWorkspace(ctx);
    const admin = await isAdmin(ctx, ws);
    return await metered(ctx, ws, (c) => model.revisionView(c, ws._id, id, revision, admin));
  },
});

/**
 * The library's History tab: its changes, newest first, a page of
 * model.LIBRARY_HISTORY_PAGE at a time (one indexed read), read only when
 * the tab is opened.
 */
export const history = mutation({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    order: v.optional(v.union(v.literal("newest"), v.literal("oldest"))),
    /** Only changes written from `since` (ms, included) to `until` (ms, not included): the Date filter. */
    since: v.optional(v.number()),
    until: v.optional(v.number()),
  },
  handler: async (ctx, { cursor, order, since, until }) => {
    const ws = await requireWorkspace(ctx);
    const admin = await isAdmin(ctx, ws);
    return await metered(ctx, ws, (c) =>
      model.libraryHistory(c, ws._id, cursor ?? null, admin, order ?? "newest", { since, until }),
    );
  },
});

/**
 * A download link for each of a concept's sources that keeps a file, by the
 * source's id: one link per source; a file too big for one link downloads
 * from its own page. Making a link reads nothing more; serving it counts.
 */
async function downloadsOf(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  sources: { cite: string; id: string }[],
): Promise<Record<string, string>> {
  const link = linker(ctx, ws);
  const out: Record<string, string> = {};
  for (const s of sources) {
    const src = await model.sourceByRef(ctx, ws._id, s.cite);
    if (!src?.storageId) continue;
    const { download_url } = await link(src.storageId, src.filename ?? src.title);
    if (download_url) out[s.id] = download_url;
  }
  return out;
}

// ---- Ask Libro (convex/ask.ts) ----------------------------------------------

/** Ask's first step for the dashboard: the signed-in person's library, counted as one call. */
export const askPrepare = internalMutation({
  args: { question: v.string(), shelf: v.optional(v.string()), offset: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const ws = await requireWorkspace(ctx);
    const userId = (await authUserId(ctx)) ?? undefined;
    return await metered(ctx, ws, (c) =>
      surfaced(() => prepareAsk(c, ws, userId ? { userId } : {}, args)),
    );
  },
});

/**
 * The Library's Ask: a question in plain words, and the concept and passage
 * that answer it, with how sure Libro is (convex/ask.ts); or, asked about
 * the library itself, Libro's report from its records (convex/librarian.ts:
 * `kind`, `understood`, and a `list`, `place`, `stats`, or `hint`). One
 * credit when Libro reads; free when it answered the same question lately.
 * `offset`: the person's minutes east of UTC, for "today" and "last week".
 */
export const ask = action({
  args: { question: v.string(), shelf: v.optional(v.string()), offset: v.optional(v.number()) },
  handler: async (ctx, args): Promise<WithDirs<AskResult>> =>
    withDirs(await runAsk(ctx, await ctx.runMutation(internal.dashboard.askPrepare, args))),
});

type Dir<T> = T & { dir: string };
type WithDirs<R extends AskResult> = Omit<R, "answer" | "maybe" | "runners_up" | "results"> & {
  answer: Dir<NonNullable<R["answer"]>> | null;
  maybe: Dir<R["maybe"][number]>[];
  runners_up: Dir<R["runners_up"][number]>[];
  results: Dir<R["results"][number]>[];
};

/** An answer's concepts each with its folder ("" at the root), for the explorer to show where it sits. Pure. */
export function withDirs(r: AskResult): WithDirs<AskResult> {
  const d = <T extends { id: string }>(x: T): Dir<T> => ({ ...x, dir: dirOf(x.id) });
  return {
    ...r,
    answer: r.answer ? d(r.answer) : null,
    maybe: r.maybe.map(d),
    runners_up: r.runners_up.map(d),
    results: r.results.map(d),
  };
}
