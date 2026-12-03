/**
 * Libro: librocat's librarian, a cat. Libro is library rules and one cheap
 * model, Jev, and it writes nothing: the person's own agent does the writing
 * (merges, descriptions), which it does better.
 *
 * The mechanical pass needs no model: once a week per workspace it reads the
 * library and puts proposals on a review shelf:
 *
 *   supersede  two live concepts carry the same title: the older is
 *              superseded by the newer.
 *   deprecate  a stable concept already carries `superseded_by`, or is old and
 *              was never retrieved: retire it.
 *   synonym    two tags are spellings of one another (plural, hyphen,
 *              underscore, space): file the rarer under the common one in the
 *              thesaurus.
 *
 * After each review, Jev (a model, but a cheap judgment, not generation)
 * screens the library: pairs that say the same thing (pairsScreen), from
 * concepts that share a shelf and tags or title words, and from each
 * concept written since the last review and its nearest by words on any
 * shelf; and what is tied to a date, a version, a
 * price, or a person, for a review date (datesScreen); and tags that mean
 * the same thing though they are spelled apart, `k8s` and `kubernetes`, for a
 * synonym (synonymsScreen). A `gap` proposal (a
 * concept a question that found no answer is about) came from the screens
 * by meaning, until 2026-10-20: the ones still on a shelf are decided as
 * before.
 *
 * The person's own agent works the shelf with them, through the MCP tools
 * `review_shelf`, `propose` (a merge with its draft, which Jev checks), and
 * `decide` (convex/mcp.ts; the knowledge-review skill says how).
 *
 * What Jev does, and what it leaves to the agent: Jev takes work that runs
 * unattended (the review, crons, the source watch), that is a bounded
 * judgment (a probability or a choice, never new text), and that is capped
 * per run or metered. The person's own agent does the writing, the reading
 * of files, the reasoning in several steps, the talking with the person, and
 * the judgments made at write time (`possible_duplicates` on `ingest`), at no
 * cost to librocat. So there is no Jev call per search or per write.
 *
 * Libro proposes, a person decides: nothing changes until a member approves,
 * on the dashboard or through their agent, and every approval is a revision
 * by the proposal's author (`by: "libro"`, or the agent that filed it).
 */

import { assertNoSecrets, isStale, reviewDate, staleAfterOf, stem } from "@librocat/core/format";
import { shelfOf, THESAURUS_ID, type Thesaurus } from "@librocat/core/library";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
  mutation,
  type QueryCtx,
} from "./_generated/server";
import { hasAi } from "./ai";
import {
  applyChange,
  checkNote,
  conflictFor,
  DECIDE_ON_DASHBOARD,
  decideChanges,
  mayApprove,
  tellApproved,
} from "./changes";
import { type Evaluation, evaluate, type Question, yes } from "./jev";
import { roleIn } from "./membership";
import {
  bodyOf,
  fileProposal,
  getByCid,
  getConcept,
  isChangeKind,
  MAX_BODY_BYTES,
  MAX_RELATED,
  OPEN_COUNTED,
  openChanges,
  openProposals,
  paidFeatures,
  relatedOf,
  rename,
  retag,
  scanConcepts,
  setTerm,
  thesaurusOf,
  update,
  type Writer,
  wordNeighbors,
} from "./model";
import { doneBy, groupOf, isNewKind, routeOf } from "./routing";
import { shelvesOf } from "./shelves";
import { authUserId, requireWritableWorkspace } from "./workspaces";

const KINDS = [
  "supersede",
  "deprecate",
  "synonym",
  "merge",
  "stale",
  "date",
  "gap",
  "related",
  "shelve",
] as const;
type Kind = (typeof KINDS)[number];
export type Draft = { title?: string; description?: string; tags?: string[]; body?: string };
type Proposal = {
  kind: Kind;
  subject: string;
  target?: string;
  reason: string;
  draft?: Draft;
  sure?: boolean;
};

/** Never-retrieved concepts older than this are pulled for review. */
const NEVER_RETRIEVED_DAYS = 90;

/** Fold a title or tag to a comparison key: lowercase, no punctuation, no plural s. */
export function foldKey(text: string): string {
  const k = text
    .toLowerCase()
    .replace(/[_\-\s]+/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .trim();
  return k.endsWith("s") && k.length > 3 ? k.slice(0, -1) : k;
}

/** Compute the shelf for a workspace from its concepts. Pure, so tests can call it. */
export function proposalsFor(
  docs: Pick<
    Doc<"concepts">,
    "cid" | "title" | "status" | "tags" | "frontmatter" | "_creationTime" | "lastAccessedAt"
  >[],
  preferredTags: Set<string>,
  now = Date.now(),
): Proposal[] {
  const out: Proposal[] = [];
  const live = docs.filter((d) => d.cid !== THESAURUS_ID);

  // supersede: the same folded title on two live concepts. (Not the file
  // name: readme, overview, and index recur on every shelf by design.)
  const byTitle = new Map<string, typeof live>();
  for (const d of live) {
    if (d.status === "deprecated" || !d.title) continue;
    const k = foldKey(d.title);
    byTitle.set(k, [...(byTitle.get(k) ?? []), d]);
  }
  for (const group of byTitle.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) => a._creationTime - b._creationTime);
    const newest = sorted[sorted.length - 1];
    for (const older of sorted.slice(0, -1)) {
      out.push({
        kind: "supersede",
        subject: older.cid,
        target: newest.cid,
        reason: `Same title as ${newest.cid}, which is newer.`,
      });
    }
  }

  // stale: past its own review date (OKF stale_after). The date is the
  // target, so a concept verified and later overdue again comes back.
  for (const d of live) {
    if (d.status === "deprecated") continue;
    const fm = (d.frontmatter ?? {}) as Record<string, unknown>;
    if (!isStale(fm.stale_after, now)) continue;
    const date = staleAfterOf(fm) as string;
    out.push({
      kind: "stale",
      subject: d.cid,
      target: date,
      reason: `Its review date, ${humanDate(date.slice(0, 10))}, has passed. Still true?`,
    });
  }

  // deprecate: stable but superseded, or old and never retrieved.
  const cutoff = now - NEVER_RETRIEVED_DAYS * 86_400_000;
  for (const d of live) {
    if (d.status === "deprecated") continue;
    const fm = (d.frontmatter ?? {}) as Record<string, unknown>;
    if (fm.supersededBy) {
      out.push({
        kind: "deprecate",
        subject: d.cid,
        reason: `Superseded by ${String(fm.supersededBy)} but still ${d.status}.`,
      });
    } else if (d._creationTime < cutoff && (!d.lastAccessedAt || d.lastAccessedAt < cutoff)) {
      out.push({
        kind: "deprecate",
        subject: d.cid,
        reason: `Never retrieved in ${NEVER_RETRIEVED_DAYS} days.`,
      });
    }
  }

  // synonym: two tags with the same folded key; the more frequent (or the
  // preferred one) is the target.
  const count = new Map<string, number>();
  for (const d of live) for (const t of d.tags) count.set(t, (count.get(t) ?? 0) + 1);
  const byFold = new Map<string, string[]>();
  for (const t of count.keys()) byFold.set(foldKey(t), [...(byFold.get(foldKey(t)) ?? []), t]);
  for (const tags of byFold.values()) {
    if (tags.length < 2) continue;
    const ranked = [...tags].sort((a, b) => {
      const pa = preferredTags.has(a) ? 1 : 0;
      const pb = preferredTags.has(b) ? 1 : 0;
      return pb - pa || (count.get(b) ?? 0) - (count.get(a) ?? 0) || a.localeCompare(b);
    });
    const preferred = ranked[0];
    for (const other of ranked.slice(1)) {
      // Two preferred tags are distinct on purpose; the thesaurus would refuse the fold.
      if (preferredTags.has(other)) continue;
      out.push({
        kind: "synonym",
        subject: other,
        target: preferred,
        reason: `"${other}" reads as "${preferred}": ${usedOn(count.get(other) ?? 0, count.get(preferred) ?? 0)}.`,
        // Two spellings of one tag: Libro is sure.
        sure: true,
      });
    }
  }
  return out;
}

/** Run the review for one workspace and file new proposals. Returns how many are new. */
async function reviewWorkspace(ctx: MutationCtx, ws: Doc<"workspaces">): Promise<number> {
  // What changed lately, at most SCAN: a library bigger than one pass is
  // reviewed where it moves.
  const { docs } = await scanConcepts(ctx, ws, "recent");
  const th = await thesaurusOf(ctx, ws._id);
  const preferred = new Set(Object.keys(th));
  let added = 0;
  for (const p of proposalsFor(docs, preferred)) {
    if (await fileProposal(ctx, ws._id, p, "libro")) added += 1;
  }
  return added;
}

/** Apply an approved proposal. Every change is one revision by its proposer. */
async function applyProposal(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  p: Doc<"proposals">,
  date?: string,
  /** Who approved it: on a change request's revision (convex/changes.ts). */
  approver?: string,
) {
  // A change request: the agent's own write, made now (convex/changes.ts).
  if (isChangeKind(p.kind)) {
    await applyChange(ctx, ws, p, approver);
    return;
  }
  // The proposal's author writes it: Libro, or the agent that filed it.
  const by: Writer = { by: p.by ?? "libro", userId: p.userId, client: p.client };
  if (p.kind === "supersede") {
    if (!p.target) throw new Error("supersede needs a target");
    await update(ctx, ws, p.subject, { superseded_by: p.target }, by);
    return;
  }
  // A suggested review date becomes the concept's OKF stale_after, or the
  // date the person picked instead.
  if (p.kind === "date") {
    const target = date ?? p.target;
    if (!target) throw new Error("date needs a target");
    await update(ctx, ws, p.subject, { stale_after: target }, by);
    return;
  }
  // "Mark stale": its review date is today, so every read says `stale`
  // until someone verifies or updates it.
  if (p.kind === "gap") {
    await update(ctx, ws, p.subject, { stale_after: reviewDate(Date.now(), 0) }, by);
    return;
  }
  // Approving a stale proposal retires the concept; "verify" (decide) keeps it.
  if (p.kind === "deprecate" || p.kind === "stale") {
    await update(ctx, ws, p.subject, { status: "deprecated" }, by);
    return;
  }
  // A see-also: the target joins the subject's frontmatter `related`.
  if (p.kind === "related") {
    if (!p.target) throw new Error("related needs a target");
    const row = await getByCid(ctx, ws._id, p.subject);
    if (!row) throw new Error(`concept not found: ${p.subject}`);
    const had = relatedOf(row.frontmatter as Record<string, unknown>);
    if (had.includes(p.target)) return;
    await update(ctx, ws, p.subject, { related: [...had, p.target] }, by);
    return;
  }
  // A shelf for a concept with none: move it there, links and all.
  if (p.kind === "shelve") {
    if (!p.target) throw new Error("shelve needs a shelf");
    await rename(ctx, ws, p.subject, shelvedId(p.subject, p.target), by);
    return;
  }
  if (p.kind === "merge") {
    if (!p.target) throw new Error("merge needs a target");
    // Rewrite the target with Libro's draft, then supersede the subject.
    await update(ctx, ws, p.target, { ...(p.draft ?? {}) }, by);
    await update(ctx, ws, p.subject, { superseded_by: p.target }, by);
    return;
  }
  // synonym: file `subject` under `target` as a use-for term, and retag the
  // concepts that carry it, so the fold applies to the library, not only to
  // future writes.
  if (!p.target) throw new Error("synonym needs a target");
  const th = await thesaurusOf(ctx, ws._id);
  const term = th[p.target] ?? {};
  await setTerm(
    ctx,
    ws,
    p.target,
    { ...term, use_for: [...new Set([...(term.use_for ?? []), p.subject])] },
    by,
  );
  // The retag runs on its own, a page a transaction: approving many proposals
  // at once (approveAll) can't stack their pages into one transaction.
  await ctx.scheduler.runAfter(0, internal.libro.retagMore, {
    workspaceId: ws._id,
    from: p.subject,
    to: p.target,
    by,
  });
}

/** Where a `shelve` proposal moves a concept: onto the shelf, its id after it. Pure. */
export const shelvedId = (cid: string, shelf: string) => `${shelf}/${cid}`;

/** A write's author (model.ts Writer), as a scheduled function's argument. */
const writer = v.union(
  v.string(),
  v.object({ by: v.string(), userId: v.optional(v.string()), client: v.optional(v.string()) }),
);

/** A retag, a page a transaction (model.ts RETAG_PAGE), each change a revision by `by`. */
export const retagMore = internalMutation({
  // Optional: a page scheduled before revisions were kept carries none (it was Libro's).
  args: {
    workspaceId: v.id("workspaces"),
    from: v.string(),
    to: v.string(),
    by: v.optional(writer),
  },
  handler: async (ctx, { workspaceId, from, to, by = "libro" }) => {
    if (!(await ctx.db.get(workspaceId))) return;
    const { more } = await retag(ctx, workspaceId, from, to, by);
    if (more) {
      await ctx.scheduler.runAfter(0, internal.libro.retagMore, { workspaceId, from, to, by });
    }
  },
});

/**
 * "Review now" and the weekly cron share one cooldown, timestamped on the
 * workspace (`libroRunAt`): Jev's screens cost a little each, so a review can
 * start at most once an hour, however often the button is pressed.
 */
const RUN_COOLDOWN_MS = 60 * 60 * 1_000;

/** A ConvexError, so the dashboard can tell "too soon" from a failure (dashboard/libro/actions.ts). */
function cooldownError(ws: Doc<"workspaces">): ConvexError<string> | null {
  if (!ws.libroRunAt) return null;
  const retryAt = ws.libroRunAt + RUN_COOLDOWN_MS;
  if (Date.now() >= retryAt) return null;
  return new ConvexError(
    `Libro just ran for this workspace — try again at ${new Date(retryAt).toISOString()}.`,
  );
}

/**
 * Libraries one run of the weekly round schedules: a mutation may schedule
 * at most 1,000 functions, so the round goes a page at a time (`cursor`).
 */
export const ROUND_PAGE = 200;
/** Between one library's review and the next, so the round doesn't crowd out uploads and cataloging. */
const REVIEW_SPACING_MS = 250;

/**
 * Weekly cron: one review mutation per workspace, so each runs in its own
 * transaction (Convex caps what one mutation may read), a little apart, a
 * page of libraries per run.
 */
export const reviewAll = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db
      .query("workspaces")
      .paginate({ numItems: ROUND_PAGE, cursor: cursor ?? null });
    for (const [i, ws] of page.page.entries()) {
      // Paused past its owner's one Free library (grace.ts): nothing to review for.
      if (ws.pausedAt !== undefined) continue;
      await ctx.scheduler.runAfter(i * REVIEW_SPACING_MS, internal.libro.reviewOne, {
        workspaceId: ws._id,
      });
    }
    // The next page once this one's reviews have started.
    if (!page.isDone) {
      await ctx.scheduler.runAfter(page.page.length * REVIEW_SPACING_MS, internal.libro.reviewAll, {
        cursor: page.continueCursor,
      });
    }
    return { scheduled: page.page.length };
  },
});

/** An idle Free library is still reviewed this often, for concepts nobody reads. */
const IDLE_REVIEW_MS = 28 * 86_400_000;

/**
 * Free is reviewed weekly while the library is being written, and every 28
 * days while it sits idle, so idle libraries cost almost nothing and
 * never-read concepts still reach the shelf.
 */
async function freeReviewDue(ctx: MutationCtx, ws: Doc<"workspaces">): Promise<boolean> {
  const last = ws.libroRunAt ?? 0;
  if (Date.now() - last >= IDLE_REVIEW_MS) return true;
  const written = await ctx.db
    .query("revisions")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id).gt("_creationTime", last))
    .first();
  return written !== null;
}

export const reviewOne = internalMutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }) => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return { proposals: 0 };
    const free = !paidFeatures(ws.plan);
    if (free && !(await freeReviewDue(ctx, ws))) return { proposals: 0, skipped: true };
    // The cron is what the cooldown is measured against, so it always runs
    // regardless of any prior "Review now" click — only the dashboard
    // button is refused, never the weekly pass itself.
    await ctx.db.patch(ws._id, { libroRunAt: Date.now() });
    const proposals = await reviewWorkspace(ctx, ws);
    await scheduleScreens(ctx, ws);
    if (!free) {
      // Source watch: fetch again the kept pages concepts cite (convex/fetching.ts).
      await ctx.scheduler.runAfter(0, internal.fetching.watch, { workspaceId: ws._id });
    }
    return { proposals };
  },
});

// ---- Jev screening --------------------------------------------------------
//
// After each review, on every plan with Jev: code finds pairs of concepts
// that might say the same thing, two ways, and Jev, in one cheap typed
// request, confirms which do. Within a shelf, pairs that share tags or most
// of a title. Across the library, each concept written or changed since the
// last review and its nearest by words (model.ts wordNeighbors: the catalog
// index, stemmed and through the thesaurus), which finds a rewording on
// another shelf that no title comparison would. Confirmed pairs go on the
// review shelf as supersede proposals, like the mechanical ones. Merging two
// of them is writing, so it is the person's agent's: it reads both and files
// a merge with its draft (convex/mcp.ts `propose`).

const SCREEN_PAIRS = 20;
/** Concepts written since the last review that look up their neighbors, newest first. */
const SCREEN_RECENT = 50;
/** Neighbors by words each of those concepts looks up. */
const SCREEN_NEIGHBORS = 5;
export const SAME = 0.85;

// ---- Libro is sure --------------------------------------------------------
//
// Libro acts on nothing alone: everything it finds waits for a person. An
// item whose judgment clears the bar Libro would have needed to act alone is
// marked `sure` (each is still decided on its own row; approveAll's `sure`
// is kept only for older tabs). The bars are TypeSafe's advice for acting
// without a person (well above the 0.7 starting point), checked by
// probe:judge's cases (judgeCases.ts).

/** Two tags mean one thing (Jev's synonym screen). */
export const SURE_TAG = 0.95;
/** A concept makes a time-bound claim of a kind (review dates); a date it writes out is sure. */
export const SURE_DATE = 0.9;
/** A pair is one subject (the pair screen), and the newer states every part of the older. */
export const SURE_SAME = 0.95;
export const SURE_COVERED = 0.9;
/** A merge draft says only what its two concepts say (checkDraft's support). */
export const SURE_SUPPORT = 0.9;
/** "See also": filed at RELATED, sure at SURE_RELATED. */
export const RELATED = 0.8;
export const SURE_RELATED = 0.9;
/** An unshelved concept belongs on a shelf: filed at SHELVE, sure at SURE_SHELVE. */
export const SHELVE = 0.8;
export const SURE_SHELVE = 0.9;

/** One side of a pair as Jev reads it. */
export type ScreenConcept = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  created: number;
};

export type ScreenPair = { older: ScreenConcept; newer: ScreenConcept };

/** Jev's question for each pair: one subject, so a reader needs only one? Pure. */
export function sameSubjectQuestions(n: number): Record<string, Question> {
  const questions: Record<string, Question> = {};
  for (let i = 0; i < n; i++) {
    questions[`same${i}`] = {
      type: "boolean",
      instructions: `Do \`pairs[${i}].older\` and \`pairs[${i}].newer\` describe the same thing, so a reader needs only one of them?`,
      criteria: {
        true: "the same subject: one duplicates, restates, or is an earlier version of the other",
        false: "related, but distinct subjects that both deserve a concept",
      },
    };
  }
  return questions;
}

/**
 * The pair screen's state: what the question reads of each side, its catalog
 * record. The id and when it was made stay here (which is older is the
 * pair's own order). Pure.
 */
export function screenState(pairs: ScreenPair[]) {
  const read = ({ title, description, tags }: ScreenConcept) => ({ title, description, tags });
  return { pairs: pairs.map((p) => ({ older: read(p.older), newer: read(p.newer) })) };
}

/**
 * Ask Jev which pairs are one subject: the ones it is sure of (SAME), or
 * null when Jev could not be asked (the pair screen below).
 */
export async function sameSubject(
  pairs: ScreenPair[],
  plan?: string,
): Promise<{ older: string; newer: string; p: number }[] | null> {
  if (pairs.length === 0) return [];
  const e = await evaluate(screenState(pairs), sameSubjectQuestions(pairs.length), plan);
  if (!e) return null;
  return pairs
    .map((pair, i) => ({ older: pair.older.id, newer: pair.newer.id, p: yes(e, `same${i}`) }))
    .filter((x) => x.p >= SAME);
}

const titleWords = (t: string) =>
  new Set(
    foldKey(t)
      .split(" ")
      .filter((w) => w.length > 2),
  );

/** What a pair shares: two or more tags, or most of a title's words. 0 is nothing. Pure. */
export function overlap(
  a: Pick<Doc<"concepts">, "title" | "tags">,
  b: Pick<Doc<"concepts">, "title" | "tags">,
): number {
  const sharedTags = a.tags.filter((t) => b.tags.includes(t)).length;
  const wa = titleWords(a.title ?? "");
  const wb = titleWords(b.title ?? "");
  const both = [...wa].filter((w) => wb.has(w)).length;
  const jaccard = wa.size + wb.size - both > 0 ? both / (wa.size + wb.size - both) : 0;
  return sharedTags >= 2 ? 1 + sharedTags : jaccard >= 0.5 ? jaccard : 0;
}

/** A candidate pair: what the two share, and, from the word index, the neighbor's rank (0 is nearest). */
export type Candidate<T> = { a: T; b: T; overlap: number; rank?: number };

/**
 * The candidates from both sources as one list, best first. A pair found
 * both ways is one candidate, with its best rank. A pair scores its overlap,
 * plus 1 / (1 + rank) when the word index found it: the nearest neighbor
 * counts as much as a title that shares all its words, and a pair that
 * shares tags and words comes before either alone. A pair with the same
 * folded title is left out: that one is the mechanical pass's
 * (proposalsFor). Pure.
 */
export function rankCandidates<T extends { cid: string; title?: string }>(
  candidates: Candidate<T>[],
): Candidate<T>[] {
  const byPair = new Map<string, Candidate<T>>();
  for (const c of candidates) {
    if (c.a.cid === c.b.cid) continue;
    if (c.a.title && c.b.title && foldKey(c.a.title) === foldKey(c.b.title)) continue;
    const key = [c.a.cid, c.b.cid].sort().join("\n");
    const seen = byPair.get(key);
    const rank =
      seen?.rank === undefined
        ? c.rank
        : c.rank === undefined
          ? seen.rank
          : Math.min(seen.rank, c.rank);
    byPair.set(key, { ...(seen ?? c), rank });
  }
  const score = (c: Candidate<T>) => c.overlap + (c.rank === undefined ? 0 : 1 / (1 + c.rank));
  return [...byPair.values()].filter((c) => score(c) > 0).sort((x, y) => score(y) - score(x));
}

/**
 * Candidate duplicate pairs (code only). `since` is when the last review
 * ran: the concepts changed after it look up their neighbors by words.
 * Every review compares within shelves again, so a run Jev missed (an
 * outage) leaves those pairs for the next one; a word-index pair comes back
 * when either concept changes.
 */
export const screenCandidates = internalQuery({
  args: { workspaceId: v.id("workspaces"), since: v.optional(v.number()) },
  handler: async (ctx, { workspaceId, since = 0 }) => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return { pairs: [] };
    // Newest first (by_workspace_updated, descending).
    const docs = (await scanConcepts(ctx, ws, "recent")).docs.filter(
      (d) => d.cid !== THESAURUS_ID && d.status !== "deprecated",
    );
    const candidates: Candidate<Doc<"concepts">>[] = [];
    // Within a shelf: every pair, the 200 most recently changed of each.
    const byShelf = new Map<string, Doc<"concepts">[]>();
    for (const d of docs) byShelf.set(shelfOf(d.cid), [...(byShelf.get(shelfOf(d.cid)) ?? []), d]);
    for (const shelf of byShelf.values()) {
      const group = shelf.slice(0, 200);
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const a = group[i] as Doc<"concepts">;
          const b = group[j] as Doc<"concepts">;
          const score = overlap(a, b);
          if (score > 0) candidates.push({ a, b, overlap: score });
        }
      }
    }
    // Across the library: what changed since the last review, and its
    // nearest by words. At most SCREEN_RECENT lookups of a few rows each.
    const th = await thesaurusOf(ctx, workspaceId);
    const recent = docs.filter((d) => (d.updatedAt ?? d._creationTime) > since);
    for (const a of recent.slice(0, SCREEN_RECENT)) {
      const near = await wordNeighbors(ctx, workspaceId, a, th, SCREEN_NEIGHBORS);
      for (const [rank, b] of near.entries())
        candidates.push({ a, b, overlap: overlap(a, b), rank });
    }
    const pairs: ScreenPair[] = [];
    // Bounded lookups: at most five candidates read per pair screened.
    for (const { a, b } of rankCandidates(candidates).slice(0, SCREEN_PAIRS * 5)) {
      if (pairs.length === SCREEN_PAIRS) break;
      const [older, newer] = a._creationTime <= b._creationTime ? [a, b] : [b, a];
      const known = await ctx.db
        .query("proposals")
        .withIndex("by_workspace_key", (q) =>
          q
            .eq("workspaceId", workspaceId)
            .eq("kind", "supersede")
            .eq("subject", older.cid)
            .eq("target", newer.cid),
        )
        .first();
      if (known) continue;
      const brief = (d: Doc<"concepts">): ScreenConcept => ({
        id: d.cid,
        title: d.title ?? "",
        description: d.description ?? "",
        tags: d.tags,
        created: d._creationTime,
      });
      pairs.push({ older: brief(older), newer: brief(newer) });
    }
    return { pairs };
  },
});

/** File the pairs Jev judged to be one subject, as supersede proposals by "libro". */
export const fileScreened = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    pairs: v.array(
      v.object({
        older: v.string(),
        newer: v.string(),
        p: v.number(),
        /** Libro is sure: one subject (SURE_SAME), and the newer states all of the older (SURE_COVERED). */
        sure: v.optional(v.boolean()),
      }),
    ),
  },
  handler: async (ctx, { workspaceId, pairs }) => {
    let filed = 0;
    for (const { older, newer, p, sure } of pairs) {
      const reason = sure
        ? `The same subject as ${newer}, which is newer and says everything it does (Libro is ${Math.round(p * 100)}% sure).`
        : `Likely the same subject as ${newer}, which is newer (${Math.round(p * 100)}% sure).`;
      if (
        await fileProposal(
          ctx,
          workspaceId,
          { kind: "supersede", subject: older, target: newer, reason, sure },
          "libro",
        )
      ) {
        filed += 1;
      }
    }
    return filed;
  },
});

/** Pairs one review checks for coverage, and characters of the newer concept's body it shows. */
const COVERAGE_PAIRS = 5;
const COVERAGE_CUT = 6000;

/** One pair as the coverage check reads it: the older's parts, and the newer whole (cut). */
export type CoveragePair = {
  older: string;
  newer: string;
  parts: string[];
  newerText: { title: string; description: string; body: string };
};

/** Both sides of each pair, for the coverage check: the older's parts as a merge draft's are cut (draftParts). */
export const coverageSources = internalQuery({
  args: {
    workspaceId: v.id("workspaces"),
    pairs: v.array(v.object({ older: v.string(), newer: v.string() })),
  },
  handler: async (ctx, { workspaceId, pairs }): Promise<CoveragePair[]> => {
    const out: CoveragePair[] = [];
    for (const { older, newer } of pairs.slice(0, COVERAGE_PAIRS)) {
      const a = await getConcept(ctx, workspaceId, older);
      const b = await getConcept(ctx, workspaceId, newer);
      if (!a || !b) continue;
      out.push({
        older,
        newer,
        parts: draftParts({ description: a.description ?? "", body: a.body }),
        newerText: {
          title: b.title ?? "",
          description: b.description ?? "",
          body: b.body.slice(0, COVERAGE_CUT),
        },
      });
    }
    return out;
  },
});

/** The coverage check's state: each pair's older parts and newer concept, by position. Pure. */
export function coverageState(pairs: CoveragePair[]) {
  return { pairs: pairs.map((p) => ({ older: p.parts, newer: p.newerText })) };
}

/** One question a part of each pair's older concept: does the newer state it? Pure. */
export function coverageQuestions(partCounts: number[]): Record<string, Question> {
  const q: Record<string, Question> = {};
  partCounts.forEach((n, i) => {
    for (let j = 0; j < n; j++) {
      q[`cov${i}_${j}`] = {
        type: "boolean",
        instructions: `Does \`pairs[${i}].newer\` state everything \`pairs[${i}].older[${j}]\` says?`,
        criteria: {
          true: "yes: the newer concept says the same, in its own words or more fully",
          false: "no: the part says something the newer concept leaves out or contradicts",
        },
      };
    }
  });
  return q;
}

/** Each pair's least covered part (one missing fact is enough to keep both); 0 when a part has no answer. Pure. */
export function coveredOf(e: Evaluation, partCounts: number[]): number[] {
  return partCounts.map((n, i) => {
    let least = 1;
    for (let j = 0; j < n; j++) {
      if (e.answers[`cov${i}_${j}`]?.type !== "boolean") return 0;
      least = Math.min(least, yes(e, `cov${i}_${j}`));
    }
    return least;
  });
}

/**
 * Jev's pair screen, after each review. It compares within shelves each
 * time and skips a pair already proposed, so a same-shelf pair Jev missed
 * (an outage) waits for the next review (screenCandidates).
 */
export const pairsScreen = internalAction({
  args: { workspaceId: v.id("workspaces"), since: v.optional(v.number()) },
  handler: async (ctx, { workspaceId, since }): Promise<{ confirmed: number; retry?: boolean }> => {
    const { pairs } = await ctx.runQuery(internal.libro.screenCandidates, { workspaceId, since });
    if (pairs.length === 0) return { confirmed: 0 };
    const plan = await ctx.runQuery(internal.workspaces.planOf, { workspaceId });
    const same = await sameSubject(pairs, plan);
    if (same === null) return { confirmed: 0, retry: true };
    if (same.length === 0) return { confirmed: 0 };
    // The pairs nearly certain to be one subject: does the newer say all the
    // older does? Yes on every part, and Libro is sure. One more request.
    const close = same.filter((x) => x.p >= SURE_SAME).slice(0, COVERAGE_PAIRS);
    const covered = new Set<string>();
    if (close.length > 0) {
      const sides = await ctx.runQuery(internal.libro.coverageSources, {
        workspaceId,
        pairs: close.map(({ older, newer }) => ({ older, newer })),
      });
      const asked = sides.filter((x) => x.parts.length > 0);
      if (asked.length > 0) {
        const e = await evaluate(
          coverageState(asked),
          coverageQuestions(asked.map((x) => x.parts.length)),
          plan,
        );
        if (e) {
          const least = coveredOf(
            e,
            asked.map((x) => x.parts.length),
          );
          asked.forEach((x, i) => {
            if ((least[i] ?? 0) >= SURE_COVERED) covered.add(`${x.older}\n${x.newer}`);
          });
        }
      }
    }
    await ctx.runMutation(internal.libro.fileScreened, {
      workspaceId,
      pairs: same.map((x) => ({
        ...x,
        ...(covered.has(`${x.older}\n${x.newer}`) ? { sure: true } : {}),
      })),
    });
    return { confirmed: same.length };
  },
});

// ---- Review dates: what is tied to a date ---------------------------------
//
// Libro cannot see the world change, so a concept that states something tied
// to a date, a version, a price, or a person should carry a review date (OKF
// stale_after). After each review, Libro reads the concepts written or changed
// since it last looked, newest first. A date the concept writes out that has
// not passed yet needs no judgment: Libro proposes the day after it. For the
// rest Jev answers, in one typed request, which kinds of claim each one makes
// (a price, a version, an owner, a schedule), and code turns the soonest kind
// into a date. Yes/no questions are graded and answered more reliably than a
// choice among overlapping horizons. A person sets the date, picks another,
// or dismisses it, and a dismissed one stays dismissed. Every plan: it is Jev
// only.

/** Concepts read per review, and how sure Jev must be that one makes a kind of claim. */
const DATES_PER_RUN = 20;
export const KIND_SURE = 0.8;

/** Days to a review for each kind of claim, soonest first: a tie goes to the earlier. */
export const KIND_DAYS = { schedule: 30, price: 90, version: 90, owner: 182 } as const;
export type DateKind = keyof typeof KIND_DAYS;

/** Jev's question for each kind, and how a proposal's reason names it. */
const KINDS_ASKED: Record<DateKind, { asks: string; yes: string; no: string; reason: string }> = {
  schedule: {
    asks: "state a deadline, a sprint, a roadmap, or a plan for what happens next",
    yes: "yes: it says when something is due or planned to happen",
    no: "no: it names no deadline, sprint, roadmap, or plan",
    reason: "States a deadline or a plan",
  },
  price: {
    asks: "state a price, a quota, or a plan limit",
    yes: "yes: it gives what something costs, or how much of it is allowed",
    no: "no: it states no price, quota, or limit",
    reason: "States a price",
  },
  version: {
    asks: "name a software version or release that it depends on",
    yes: "yes: it names a version number or a release",
    no: "no: it names no version or release",
    reason: "Names a version",
  },
  owner: {
    asks: "name a person who owns, approves, or is responsible for something",
    yes: "yes: it names who owns, approves, or does something",
    no: "no: it names no person responsible for anything",
    reason: "Names an owner",
  },
};

/** One concept as Libro reads it for time-bound claims. */
type DatesConcept = { id: string; title: string; description: string; body: string };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = String.raw`(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?`;

/** An ISO date from its parts, or null when the day does not exist (February 30). */
function isoOf(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return d.toISOString().slice(0, 10);
}

/**
 * The soonest date a concept writes out that has not passed yet (today
 * counts), as YYYY-MM-DD, or null. It reads ISO dates (2026-10-15), dates in
 * words (October 15, 2026; Oct 15 2026; 15 October 2026), and quarters (Q4
 * 2026, read as the quarter's last day). Pure.
 */
export function statedDate(text: string, now = Date.now()): string | null {
  const today = new Date(now).toISOString().slice(0, 10);
  const found: string[] = [];
  const add = (d: string | null) => {
    if (d && d >= today) found.push(d);
  };
  const month = (m: string) => MONTHS.indexOf(m.slice(0, 3).toLowerCase()) + 1;
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    add(isoOf(Number(m[1]), Number(m[2]), Number(m[3])));
  }
  for (const m of text.matchAll(
    new RegExp(String.raw`\b${MONTH}\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b`, "gi"),
  )) {
    add(isoOf(Number(m[3]), month(m[1] as string), Number(m[2])));
  }
  for (const m of text.matchAll(
    new RegExp(String.raw`\b(\d{1,2})(?:st|nd|rd|th)?\s+${MONTH},?\s+(\d{4})\b`, "gi"),
  )) {
    add(isoOf(Number(m[3]), month(m[2] as string), Number(m[1])));
  }
  for (const m of text.matchAll(/\bQ([1-4])\s+(\d{4})\b/gi)) {
    const q = Number(m[1]);
    // Day 0 of the next quarter's first month is this quarter's last day.
    add(new Date(Date.UTC(Number(m[2]), q * 3, 0)).toISOString().slice(0, 10));
  }
  return found.sort()[0] ?? null;
}

/** "Jan 19, 2027": the dashboard's date format (src/lib/utils.ts formatDate). Pure. */
export function humanDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const name = MONTHS[(m ?? 1) - 1] as string;
  return `${name[0]?.toUpperCase()}${name.slice(1)} ${d}, ${y}`;
}

/** The day after an ISO date. Pure. */
export function dayAfter(iso: string): string {
  return new Date(Date.parse(iso) + 86_400_000).toISOString().slice(0, 10);
}

/** Jev's yes/no questions per concept: which kinds of time-bound claim it makes. Pure. */
export function datesQuestions(n: number): Record<string, Question> {
  const q: Record<string, Question> = {};
  for (let i = 0; i < n; i++) {
    for (const [kind, k] of Object.entries(KINDS_ASKED)) {
      q[`${kind}${i}`] = {
        type: "boolean",
        instructions: `Does \`concepts[${i}]\` ${k.asks}?`,
        criteria: { true: k.yes, false: k.no },
      };
    }
  }
  return q;
}

/**
 * For each concept, the soonest kind of claim Jev is sure it makes, and how
 * many days out to check it; none sure, no date. Pure.
 */
export function datesPicks(e: Evaluation, ids: string[]) {
  return ids.flatMap((id, i) => {
    for (const kind of Object.keys(KIND_DAYS) as DateKind[]) {
      const p = yes(e, `${kind}${i}`);
      if (p >= KIND_SURE) return [{ id, kind, days: KIND_DAYS[kind], p }];
    }
    return [];
  });
}

/** Why Libro proposes a review date, with the date once, as the dashboard writes it. Pure. */
export function dateReason(
  why: { stated: string } | { kind: DateKind; p: number },
  target: string,
): string {
  const ask = `Check it again by ${humanDate(target)}?`;
  if ("stated" in why) return `Says ${humanDate(why.stated)}. ${ask}`;
  return `${KINDS_ASKED[why.kind].reason} (Libro is ${Math.round(why.p * 100)}% sure). ${ask}`;
}

/** How many concepts each tag of a pair is on: "used on 1 concept each", "on 3 and 1 concepts". */
export function usedOn(a: number, b: number): string {
  if (a === b) return `used on ${a} concept${a === 1 ? "" : "s"} each`;
  return `used on ${a} and ${b} concepts`;
}

/** Whether a concept has an open proposal that would replace or retire it. */
async function aboutToGo(ctx: QueryCtx, workspaceId: Id<"workspaces">, cid: string) {
  for (const kind of ["supersede", "merge", "deprecate"] as const) {
    const open = await ctx.db
      .query("proposals")
      .withIndex("by_workspace_key", (q) =>
        q.eq("workspaceId", workspaceId).eq("kind", kind).eq("subject", cid),
      )
      .filter((q) => q.eq(q.field("status"), "open"))
      .first();
    if (open) return true;
  }
  return false;
}

/**
 * What to read: live concepts with no review date, changed since Libro last
 * looked, newest first, never one already suggested (an open suggestion
 * waits for a person; a dismissed one stays dismissed). One about to be
 * replaced or retired is left for after that is decided.
 */
export const datesCandidates = internalQuery({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }): Promise<DatesConcept[]> => {
    const changed = (d: Doc<"concepts">) => d.updatedAt ?? d._creationTime;
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return [];
    const due = (await scanConcepts(ctx, ws, "recent")).docs
      .filter(
        (d) =>
          d.cid !== THESAURUS_ID &&
          d.status !== "deprecated" &&
          !staleAfterOf(d.frontmatter as Record<string, unknown>) &&
          (d.datesCheckedAt ?? 0) < changed(d),
      )
      .sort((a, b) => changed(b) - changed(a));
    const out: DatesConcept[] = [];
    for (const d of due) {
      if (out.length === DATES_PER_RUN) break;
      const suggested = await ctx.db
        .query("proposals")
        .withIndex("by_workspace_key", (q) =>
          q.eq("workspaceId", workspaceId).eq("kind", "date").eq("subject", d.cid),
        )
        .first();
      if (suggested) continue;
      if (await aboutToGo(ctx, workspaceId, d.cid)) continue;
      const b = await bodyOf(ctx, workspaceId, d.cid);
      out.push({
        id: d.cid,
        title: d.title ?? "",
        description: d.description ?? "",
        body: (b?.body ?? "").slice(0, 1500),
      });
    }
    return out;
  },
});

/** Mark what was read, and put a review date on the shelf for what is time-bound. */
export const fileDates = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    checked: v.array(v.string()),
    found: v.array(
      v.object({
        id: v.string(),
        target: v.string(),
        reason: v.string(),
        /** A date the concept writes out, or a kind of claim at SURE_DATE. */
        sure: v.optional(v.boolean()),
      }),
    ),
  },
  handler: async (ctx, { workspaceId, checked, found }) => {
    const now = Date.now();
    for (const cid of checked) {
      const row = await getByCid(ctx, workspaceId, cid);
      if (row) await ctx.db.patch(row._id, { datesCheckedAt: now });
    }
    let filed = 0;
    for (const { id, target, reason, sure } of found) {
      const row = await getByCid(ctx, workspaceId, id);
      // A writer may have set a review date in the meantime, or a
      // proposal to replace the concept may have been filed.
      if (!row || staleAfterOf(row.frontmatter as Record<string, unknown>)) continue;
      if (await aboutToGo(ctx, workspaceId, id)) continue;
      if (
        await fileProposal(
          ctx,
          workspaceId,
          { kind: "date", subject: id, target, reason, sure },
          "libro",
        )
      ) {
        filed += 1;
      }
    }
    return filed;
  },
});

/** Libro reads what changed for claims tied to a date (above). No key: only the dates written out. */
export const datesScreen = internalAction({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }): Promise<{ asked: number; filed: number }> => {
    const concepts = await ctx.runQuery(internal.libro.datesCandidates, { workspaceId });
    if (concepts.length === 0) return { asked: 0, filed: 0 };
    const now = Date.now();
    const found: { id: string; target: string; reason: string; sure?: boolean }[] = [];
    const ask: DatesConcept[] = [];
    for (const c of concepts) {
      const stated = statedDate(`${c.title}\n${c.description}\n${c.body}`, now);
      if (!stated) {
        ask.push(c);
        continue;
      }
      const target = dayAfter(stated);
      found.push({ id: c.id, target, reason: dateReason({ stated }, target), sure: true });
    }
    const checked = found.map((f) => f.id);
    if (ask.length > 0) {
      const today = new Date(now).toISOString().slice(0, 10);
      const plan = await ctx.runQuery(internal.workspaces.planOf, { workspaceId });
      // No question names `today`, but Jev answers these better with it: sent
      // without it, probe:judge's review dates fell from 24 to 21 of 24 (the
      // last three concepts' clear kinds missed, twice running, 2026-12-01).
      const e = await evaluate({ today, concepts: ask }, datesQuestions(ask.length), plan);
      // Jev unavailable: what it was to read is not marked read, so the next
      // review asks again.
      if (e) {
        const ids = ask.map((c) => c.id);
        checked.push(...ids);
        for (const { id, kind, days, p } of datesPicks(e, ids)) {
          const target = reviewDate(now, days);
          found.push({ id, target, reason: dateReason({ kind, p }, target), sure: p >= SURE_DATE });
        }
      }
    }
    if (checked.length === 0) return { asked: 0, filed: 0 };
    const filed: number = await ctx.runMutation(internal.libro.fileDates, {
      workspaceId,
      checked,
      found,
    });
    return { asked: ask.length, filed };
  },
});

// ---- Synonyms by meaning: tags spelled apart ------------------------------
//
// The mechanical pass folds tags that are spellings of one another (the same
// foldKey). Tags that mean the same thing but share no spelling, `k8s` and
// `kubernetes`, need a judgment, so after each review code finds the pairs
// worth asking about and Jev, in one typed request, says which mean the same
// thing here. Code picks the pairs from live concepts: two tags that are
// carried together by at least two concepts, or whose words share a stem.
// It leaves out what the thesaurus already settles (a use-for term, two
// preferred tags, a pair related there) and what was proposed before. A
// confirmed pair goes on the shelf as a synonym proposal; approving it files
// the rarer tag under the more used one, and search then finds both words.

/** Tag pairs Jev reads per review, and how sure it must be that two tags mean one thing. */
const SYNONYM_PAIRS = 20;
export const SAME_TAG = 0.85;
/** Tags that carry one stem compared with one another: the most used, so a common word stays bounded. */
const STEM_GROUP = 10;
/** Concept titles shown with each tag, so Jev reads it in this library's sense. */
const TAG_EXAMPLES = 3;

/** One tag as Jev reads it: how many concepts carry it, and a few of their titles. */
export type TagSide = { tag: string; uses: number; examples: string[] };

/** A pair of tags: `a` is filed under `b` if a person approves (b is preferred, or the more used). */
export type TagPair = { a: TagSide; b: TagSide; together: number };

const tagStems = (tag: string) =>
  new Set(
    tag
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 1)
      .map(stem),
  );

/**
 * The tag pairs worth asking Jev about, best first: carried together by two
 * or more live concepts, or sharing a stem. Left out: the same foldKey (the
 * mechanical pass's), a use-for term, two preferred tags, and a pair the
 * thesaurus relates (broader, narrower, related). Ranked by how many
 * concepts carry both, then by how much the two are used. Pure.
 */
export function tagPairs(
  docs: Pick<Doc<"concepts">, "cid" | "title" | "status" | "tags">[],
  th: Thesaurus,
): TagPair[] {
  const uses = new Map<string, number>();
  const examples = new Map<string, string[]>();
  const together = new Map<string, number>();
  const key = (a: string, b: string) => (a < b ? `${a}\n${b}` : `${b}\n${a}`);
  for (const d of docs) {
    if (d.cid === THESAURUS_ID || d.status === "deprecated") continue;
    const tags = [...new Set(d.tags)];
    for (const t of tags) {
      uses.set(t, (uses.get(t) ?? 0) + 1);
      const ex = examples.get(t) ?? [];
      if (d.title && ex.length < TAG_EXAMPLES) examples.set(t, [...ex, d.title]);
    }
    for (let i = 0; i < tags.length; i++) {
      for (let j = i + 1; j < tags.length; j++) {
        const k = key(tags[i] as string, tags[j] as string);
        together.set(k, (together.get(k) ?? 0) + 1);
      }
    }
  }
  const byStem = new Map<string, string[]>();
  for (const t of uses.keys()) {
    for (const s of tagStems(t)) byStem.set(s, [...(byStem.get(s) ?? []), t]);
  }
  const candidates = new Set([...together.entries()].filter(([, n]) => n >= 2).map(([k]) => k));
  for (const group of byStem.values()) {
    const top = [...group]
      .sort((x, y) => (uses.get(y) ?? 0) - (uses.get(x) ?? 0))
      .slice(0, STEM_GROUP);
    for (let i = 0; i < top.length; i++) {
      for (let j = i + 1; j < top.length; j++)
        candidates.add(key(top[i] as string, top[j] as string));
    }
  }
  const preferred = new Set(Object.keys(th));
  const useFor = new Set(Object.values(th).flatMap((t) => t.use_for ?? []));
  const relates = (x: string, y: string) => {
    const t = th[x];
    return [...(t?.broader ?? []), ...(t?.narrower ?? []), ...(t?.related ?? [])].includes(y);
  };
  const side = (tag: string): TagSide => ({
    tag,
    uses: uses.get(tag) ?? 0,
    examples: examples.get(tag) ?? [],
  });
  const out: TagPair[] = [];
  for (const k of candidates) {
    const [x, y] = k.split("\n") as [string, string];
    if (foldKey(x) === foldKey(y)) continue;
    if (useFor.has(x) || useFor.has(y)) continue;
    if (preferred.has(x) && preferred.has(y)) continue;
    if (relates(x, y) || relates(y, x)) continue;
    // The target is the preferred tag, else the more used, else the first by name.
    const rank = (t: string) => [preferred.has(t) ? 1 : 0, uses.get(t) ?? 0] as const;
    const [px, ux] = rank(x);
    const [py, uy] = rank(y);
    const xLeads = px !== py ? px > py : ux !== uy ? ux > uy : x < y;
    const [a, b] = xLeads ? [y, x] : [x, y];
    out.push({ a: side(a), b: side(b), together: together.get(k) ?? 0 });
  }
  return out.sort(
    (p, q) =>
      q.together - p.together ||
      q.a.uses + q.b.uses - (p.a.uses + p.b.uses) ||
      p.a.tag.localeCompare(q.a.tag) ||
      p.b.tag.localeCompare(q.b.tag),
  );
}

/** Jev's question for each tag pair: do the two mean the same thing in this library? Pure. */
export function sameTagMeaningQuestions(n: number): Record<string, Question> {
  const questions: Record<string, Question> = {};
  for (let i = 0; i < n; i++) {
    questions[`sameTag${i}`] = {
      type: "boolean",
      instructions:
        `In this library, do the tags \`pairs[${i}].a.tag\` and \`pairs[${i}].b.tag\` mean the same ` +
        "thing, so one is a synonym, an abbreviation, or another name for the other? Each tag " +
        "comes with titles of concepts that carry it.",
      criteria: {
        true: "the same meaning: one is a synonym, an abbreviation, or another name for the other",
        false: "related or overlapping, but distinct: one is broader, narrower, or another thing",
      },
    };
  }
  return questions;
}

/**
 * Ask Jev which tag pairs mean one thing: the ones it is sure of (SAME_TAG),
 * or null when Jev could not be asked (the synonym screen below).
 */
export async function sameTagMeaning(
  pairs: TagPair[],
  plan?: string,
): Promise<{ subject: string; target: string; p: number }[] | null> {
  if (pairs.length === 0) return [];
  const e = await evaluate({ pairs }, sameTagMeaningQuestions(pairs.length), plan);
  if (!e) return null;
  return pairs
    .map((pair, i) => ({ subject: pair.a.tag, target: pair.b.tag, p: yes(e, `sameTag${i}`) }))
    .filter((x) => x.p >= SAME_TAG);
}

/**
 * Candidate tag pairs (code only). It reads the same pass of the library as
 * the review, and skips a pair already proposed either way round, so a
 * dismissed one stays dismissed and a run Jev missed (an outage) leaves its
 * pairs for the next review.
 */
export const synonymCandidates = internalQuery({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }): Promise<TagPair[]> => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return [];
    const { docs } = await scanConcepts(ctx, ws, "recent");
    const th = await thesaurusOf(ctx, workspaceId);
    const out: TagPair[] = [];
    // Bounded lookups: at most five candidates read per pair asked about.
    for (const pair of tagPairs(docs, th).slice(0, SYNONYM_PAIRS * 5)) {
      if (out.length === SYNONYM_PAIRS) break;
      let known = false;
      for (const [subject, target] of [
        [pair.a.tag, pair.b.tag],
        [pair.b.tag, pair.a.tag],
      ] as const) {
        const p = await ctx.db
          .query("proposals")
          .withIndex("by_workspace_key", (q) =>
            q
              .eq("workspaceId", workspaceId)
              .eq("kind", "synonym")
              .eq("subject", subject)
              .eq("target", target),
          )
          .first();
        if (p) known = true;
      }
      if (!known) out.push(pair);
    }
    return out;
  },
});

/** File the tag pairs Jev judged to mean one thing, as synonym proposals by "libro". */
export const fileSynonyms = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    pairs: v.array(v.object({ subject: v.string(), target: v.string(), p: v.number() })),
  },
  handler: async (ctx, { workspaceId, pairs }) => {
    // The thesaurus may have changed while Jev read: a pair it now settles is left out.
    const th = await thesaurusOf(ctx, workspaceId);
    const useFor = new Set(Object.values(th).flatMap((t) => t.use_for ?? []));
    let filed = 0;
    for (const { subject, target, p } of pairs) {
      if (th[subject] || useFor.has(subject) || useFor.has(target)) continue;
      const reason = `"${subject}" reads as "${target}" (Libro is ${Math.round(p * 100)}% sure).`;
      if (
        await fileProposal(
          ctx,
          workspaceId,
          { kind: "synonym", subject, target, reason, sure: p >= SURE_TAG },
          "libro",
        )
      ) {
        filed += 1;
      }
    }
    return filed;
  },
});

/** Jev's synonym screen, after each review (above). Jev down: nothing is filed, and the next review asks again. */
export const synonymsScreen = internalAction({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, { workspaceId }): Promise<{ confirmed: number; retry?: boolean }> => {
    const pairs = await ctx.runQuery(internal.libro.synonymCandidates, { workspaceId });
    if (pairs.length === 0) return { confirmed: 0 };
    const plan = await ctx.runQuery(internal.workspaces.planOf, { workspaceId });
    const same = await sameTagMeaning(pairs, plan);
    if (same === null) return { confirmed: 0, retry: true };
    if (same.length === 0) return { confirmed: 0 };
    const filed: number = await ctx.runMutation(internal.libro.fileSynonyms, {
      workspaceId,
      pairs: same,
    });
    return { confirmed: filed };
  },
});

// ---- See also: concepts a reader of one wants next ------------------------
//
// After each review, the concepts written or changed since look up their
// nearest by words (model.ts wordNeighbors), and Jev, in one typed request,
// says which pairs are distinct subjects a reader of one would want next.
// A pair it is sure enough of (RELATED) goes on the shelf as `related`;
// approving it adds the other to the concept's frontmatter `related` (a
// librocat extension, docs/okf.md), shown as a "see also" in get_concept and
// graph. Libro writes no body text. Pairs already linked, related, or
// proposed (as related, a supersede, or a merge, either way round) are left
// out, so a dismissed one stays dismissed.

/** Concepts per review that look up neighbors, neighbors each, and pairs asked about. */
const RELATED_RECENT = 20;
const RELATED_NEIGHBORS = 3;
const RELATED_PAIRS = 20;

/** One pair as Jev reads it: two catalog records. `a` gets the see-also. */
export type RelatedPair = {
  a: { id: string; title: string; description: string; tags: string[] };
  b: { id: string; title: string; description: string; tags: string[] };
};

/** Jev's question for each pair: distinct subjects a reader of one wants next? Pure. */
export function relatedQuestions(n: number): Record<string, Question> {
  const q: Record<string, Question> = {};
  for (let i = 0; i < n; i++) {
    q[`related${i}`] = {
      type: "boolean",
      instructions:
        `Would someone who just read \`pairs[${i}].a\` want to read \`pairs[${i}].b\` next, because ` +
        "`b` explains, decides, or continues something `a` relies on?",
      criteria: {
        true:
          "closely connected but distinct subjects: one explains, decides, or continues the " +
          "other, or both work on the same thing (a key, a setting, a system) from different sides",
        false:
          "unrelated, only on the same broad topic, or the same subject said twice (a duplicate)",
      },
    };
  }
  return q;
}

/** The pairs Jev is sure enough of (RELATED), each with its probability. Pure. */
export function relatedPicks(e: Evaluation, pairs: RelatedPair[]) {
  return pairs
    .map((pair, i) => ({ subject: pair.a.id, target: pair.b.id, p: yes(e, `related${i}`) }))
    .filter((x) => x.p >= RELATED);
}

/** Whether a proposal of any of `kinds` exists for the pair, either way round. */
async function proposedEither(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
  a: string,
  b: string,
  kinds: readonly Kind[],
) {
  for (const kind of kinds) {
    for (const [subject, target] of [
      [a, b],
      [b, a],
    ] as const) {
      const p = await ctx.db
        .query("proposals")
        .withIndex("by_workspace_key", (q) =>
          q
            .eq("workspaceId", workspaceId)
            .eq("kind", kind)
            .eq("subject", subject)
            .eq("target", target),
        )
        .first();
      if (p) return true;
    }
  }
  return false;
}

/** Whether two concepts are already tied: a link either way, or a see-also either way. Pure. */
export function alreadyTied(
  a: { cid: string; links: string[]; frontmatter?: unknown },
  b: { cid: string; links: string[]; frontmatter?: unknown },
): boolean {
  const rel = (d: { frontmatter?: unknown }) =>
    relatedOf(d.frontmatter as Record<string, unknown> | undefined);
  return (
    a.links.includes(b.cid) ||
    b.links.includes(a.cid) ||
    rel(a).includes(b.cid) ||
    rel(b).includes(a.cid)
  );
}

/** Candidate see-also pairs (code only): what changed since the last review, and its nearest by words. */
export const relatedCandidates = internalQuery({
  args: { workspaceId: v.id("workspaces"), since: v.optional(v.number()) },
  handler: async (ctx, { workspaceId, since = 0 }): Promise<RelatedPair[]> => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return [];
    const docs = (await scanConcepts(ctx, ws, "recent")).docs.filter(
      (d) =>
        d.cid !== THESAURUS_ID &&
        d.status !== "deprecated" &&
        (d.updatedAt ?? d._creationTime) > since &&
        relatedOf(d.frontmatter as Record<string, unknown>).length < MAX_RELATED,
    );
    const th = await thesaurusOf(ctx, workspaceId);
    const brief = (d: Doc<"concepts">) => ({
      id: d.cid,
      title: d.title ?? "",
      description: d.description ?? "",
      tags: d.tags,
    });
    const out: RelatedPair[] = [];
    const seen = new Set<string>();
    for (const a of docs.slice(0, RELATED_RECENT)) {
      if (out.length === RELATED_PAIRS) break;
      for (const b of await wordNeighbors(ctx, workspaceId, a, th, RELATED_NEIGHBORS)) {
        if (out.length === RELATED_PAIRS) break;
        const key = [a.cid, b.cid].sort().join("\n");
        if (seen.has(key) || alreadyTied(a, b)) continue;
        seen.add(key);
        if (await proposedEither(ctx, workspaceId, a.cid, b.cid, ["related", "supersede", "merge"]))
          continue;
        out.push({ a: brief(a), b: brief(b) });
      }
    }
    return out;
  },
});

/** File the see-also pairs Jev is sure enough of, as `related` proposals by "libro". */
export const fileRelated = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    pairs: v.array(v.object({ subject: v.string(), target: v.string(), p: v.number() })),
  },
  handler: async (ctx, { workspaceId, pairs }) => {
    let filed = 0;
    for (const { subject, target, p } of pairs) {
      const a = await getByCid(ctx, workspaceId, subject);
      const b = await getByCid(ctx, workspaceId, target);
      // Either changed or went while Jev read: tied meanwhile, or full.
      if (!a || !b || alreadyTied(a, b)) continue;
      if (relatedOf(a.frontmatter as Record<string, unknown>).length >= MAX_RELATED) continue;
      if (await proposedEither(ctx, workspaceId, subject, target, ["related"])) continue;
      const reason = `A reader of it may want ${b.title ? `"${b.title}"` : target} next (Libro is ${Math.round(p * 100)}% sure). Approving adds it as a see-also.`;
      if (
        await fileProposal(
          ctx,
          workspaceId,
          { kind: "related", subject, target, reason, sure: p >= SURE_RELATED },
          "libro",
        )
      ) {
        filed += 1;
      }
    }
    return filed;
  },
});

/** Libro's see-also screen, after each review (above). Jev down: nothing is filed. */
export const relatedScreen = internalAction({
  args: { workspaceId: v.id("workspaces"), since: v.optional(v.number()) },
  handler: async (ctx, { workspaceId, since }): Promise<{ filed: number; retry?: boolean }> => {
    const pairs = await ctx.runQuery(internal.libro.relatedCandidates, { workspaceId, since });
    if (pairs.length === 0) return { filed: 0 };
    const plan = await ctx.runQuery(internal.workspaces.planOf, { workspaceId });
    const e = await evaluate({ pairs }, relatedQuestions(pairs.length), plan);
    if (!e) return { filed: 0, retry: true };
    const picks = relatedPicks(e, pairs);
    if (picks.length === 0) return { filed: 0 };
    const filed: number = await ctx.runMutation(internal.libro.fileRelated, {
      workspaceId,
      pairs: picks,
    });
    return { filed };
  },
});

// ---- Shelving: a concept with no shelf ------------------------------------
//
// In a library with two shelves or more, a concept written with no shelf
// (an id without `/`) is likely a project's. After each review, Jev reads up
// to SHELVE_PER_RUN such concepts changed since, with the library's shelves
// (each with a few titles on it), and picks a shelf for each, or none. A
// pick it is sure enough of (SHELVE) goes on the shelf as `shelve`;
// approving moves the concept to `<shelf>/<id>`, rewriting every link to it
// (model.ts rename), and its old id says where it went.

const SHELVE_PER_RUN = 20;
/** Shelves offered (the most recently changed), and titles shown for each. */
const SHELVE_SHELVES = 50;
const SHELVE_TITLES = 3;

/** A shelf as Jev reads it: its name, a few titles on it, and its scope note when it has one. */
export type ShelfChoice = { shelf: string; titles: string[]; about?: string };
/** A concept with no shelf, as Jev reads it. */
export type ShelveConcept = { id: string; title: string; description: string; tags: string[] };

/**
 * The shelving Choice's options: `s<i>` for `shelves[i]`, and `none`. Also
 * Ask Libro's "which shelf does this belong on" (librarian.ts). Pure.
 */
export function shelveCriteria(shelves: ShelfChoice[]): Record<string, string> {
  const criteria: Record<string, string> = {};
  shelves.forEach((s, i) => {
    criteria[`s${i}`] =
      `it is part of the "${s.shelf}" area${s.about ? ` (${s.about})` : ""}` +
      (s.titles.length > 0 ? `, whose concepts include: ${s.titles.join("; ")}` : "");
  });
  criteria.none = "it is part of none of these areas";
  return criteria;
}

/** One Choice a concept: which shelf, or none. Options are `s<i>` (`shelves[i]`) and `none`. Pure. */
export function shelveQuestions(n: number, shelves: ShelfChoice[]): Record<string, Question> {
  const criteria = shelveCriteria(shelves);
  const q: Record<string, Question> = {};
  for (let i = 0; i < n; i++) {
    q[`shelf${i}`] = {
      type: "choice",
      instructions:
        `A shelf holds one project or area of this library. Which shelf does \`concepts[${i}]\` ` +
        "belong on? Judge by the area its subject is part of, not by shared words.",
      criteria,
    };
  }
  return q;
}

/** Each concept's shelf, when Jev picked one (not none) with SHELVE or more. Pure. */
export function shelvePicks(e: Evaluation, ids: string[], shelves: ShelfChoice[]) {
  return ids.flatMap((id, i) => {
    const a = e.answers[`shelf${i}`];
    if (a?.type !== "choice") return [];
    const ranked = Object.entries(a.probabilities ?? {}).sort((x, y) => y[1] - x[1]);
    const [top, p] = ranked[0] ?? [a.choice, 0];
    if (!top || top === "none" || !/^s\d+$/.test(top)) return [];
    const shelf = shelves[Number(top.slice(1))]?.shelf;
    return shelf && p >= SHELVE ? [{ id, shelf, p }] : [];
  });
}

/** The unshelved concepts to place and the shelves to offer; none when the library has fewer than two shelves. */
export const shelveCandidates = internalQuery({
  args: { workspaceId: v.id("workspaces"), since: v.optional(v.number()) },
  handler: async (
    ctx,
    { workspaceId, since = 0 },
  ): Promise<{ concepts: ShelveConcept[]; shelves: ShelfChoice[] }> => {
    const none = { concepts: [], shelves: [] };
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return none;
    const named = (await shelvesOf(ctx, workspaceId)).shelves.filter((s) => s.shelf !== "");
    if (named.length < 2) return none;
    const concepts: ShelveConcept[] = [];
    for (const d of (await scanConcepts(ctx, ws, "recent")).docs) {
      if (concepts.length === SHELVE_PER_RUN) break;
      if (d.cid === THESAURUS_ID || d.cid.includes("/") || d.status === "deprecated") continue;
      if ((d.updatedAt ?? d._creationTime) <= since) continue;
      const asked = await ctx.db
        .query("proposals")
        .withIndex("by_workspace_key", (q) =>
          q.eq("workspaceId", workspaceId).eq("kind", "shelve").eq("subject", d.cid),
        )
        .first();
      if (asked) continue;
      concepts.push({
        id: d.cid,
        title: d.title ?? "",
        description: d.description ?? "",
        tags: d.tags,
      });
    }
    if (concepts.length === 0) return none;
    const shelves: ShelfChoice[] = [];
    for (const s of named.slice(0, SHELVE_SHELVES)) {
      const on = await ctx.db
        .query("concepts")
        .withIndex("by_workspace_cid", (q) =>
          q.eq("workspaceId", workspaceId).gte("cid", `${s.shelf}/`).lt("cid", `${s.shelf}/￿`),
        )
        .take(SHELVE_TITLES);
      shelves.push({ shelf: s.shelf, titles: on.map((d) => d.title || d.cid) });
    }
    return { concepts, shelves };
  },
});

/** File the shelves Jev picked, as `shelve` proposals by "libro" (`target` is the shelf). */
export const fileShelve = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    picks: v.array(v.object({ id: v.string(), shelf: v.string(), p: v.number() })),
  },
  handler: async (ctx, { workspaceId, picks }) => {
    let filed = 0;
    for (const { id, shelf, p } of picks) {
      const row = await getByCid(ctx, workspaceId, id);
      // Moved, renamed, or its new id taken meanwhile.
      if (!row || id.includes("/") || (await getByCid(ctx, workspaceId, `${shelf}/${id}`))) {
        continue;
      }
      const reason = `Belongs on the ${shelf} shelf, as ${shelf}/${id} (Libro is ${Math.round(p * 100)}% sure). Moving it rewrites the links to it.`;
      if (
        await fileProposal(
          ctx,
          workspaceId,
          { kind: "shelve", subject: id, target: shelf, reason, sure: p >= SURE_SHELVE },
          "libro",
        )
      ) {
        filed += 1;
      }
    }
    return filed;
  },
});

/** Libro's shelving screen, after each review (above). Jev down: nothing is filed. */
export const shelveScreen = internalAction({
  args: { workspaceId: v.id("workspaces"), since: v.optional(v.number()) },
  handler: async (ctx, { workspaceId, since }): Promise<{ filed: number; retry?: boolean }> => {
    const { concepts, shelves } = await ctx.runQuery(internal.libro.shelveCandidates, {
      workspaceId,
      since,
    });
    if (concepts.length === 0) return { filed: 0 };
    const plan = await ctx.runQuery(internal.workspaces.planOf, { workspaceId });
    const e = await evaluate({ concepts }, shelveQuestions(concepts.length, shelves), plan);
    if (!e) return { filed: 0, retry: true };
    const picks = shelvePicks(
      e,
      concepts.map((c) => c.id),
      shelves,
    );
    if (picks.length === 0) return { filed: 0 };
    const filed: number = await ctx.runMutation(internal.libro.fileShelve, { workspaceId, picks });
    return { filed };
  },
});

// ---- Source watch: does the change matter --------------------------------
//
// On paid plans, the review fetches again the kept pages concepts cite
// (convex/fetching.ts watch). A page changes for many reasons (a date in the
// footer, a new section), so instead of putting every concept that cites it
// up for review, Jev reads what changed and each citing concept's catalog
// record, and only the ones it judges affected come up (`stale`, by Libro).
// Jev down, off, or absent: every citing concept comes up, as before.

/** Citing concepts Jev judges per changed page, and how sure it must be that one is affected. */
export const WATCH_JUDGED = 20;
export const AFFECTED = 0.6;
/** Characters of a change kept per side (what went, what came), and of context around it. */
const CHANGE_CHARS = 400;
const CHANGE_CONTEXT = 60;

/** What changed on a page: the text that went and the text that came, each bounded. */
export type Change = { removed: string; added: string };

/** One citing concept as Jev reads it: its catalog record. */
export type WatchConcept = { id: string; title: string; description: string };

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/**
 * A short account of how a page's text changed: the paragraphs only the old
 * text has and the ones only the new text has, without the start and end the
 * two share (a little of it kept for context), each side at most `max`
 * characters. Pure.
 */
export function changeSummary(before: string, after: string, max = CHANGE_CHARS): Change {
  const paras = (t: string) =>
    t
      .split(/\n+/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter(Boolean);
  const a = paras(before);
  const b = paras(after);
  const inA = new Set(a);
  const inB = new Set(b);
  const removed = a.filter((p) => !inB.has(p)).join("\n");
  const added = b.filter((p) => !inA.has(p)).join("\n");
  let start = 0;
  while (start < removed.length && start < added.length && removed[start] === added[start]) start++;
  let end = 0;
  while (
    end < removed.length - start &&
    end < added.length - start &&
    removed[removed.length - 1 - end] === added[added.length - 1 - end]
  ) {
    end++;
  }
  const from = Math.max(0, start - CHANGE_CONTEXT);
  const trim = Math.max(0, end - CHANGE_CONTEXT);
  const cut = (s: string) => {
    const mid = s.slice(from, s.length - trim);
    return `${from > 0 ? "…" : ""}${clip(mid, max - (from > 0 ? 1 : 0) - (trim > 0 ? 1 : 0))}${trim > 0 ? "…" : ""}`;
  };
  return { removed: removed ? cut(removed) : "", added: added ? cut(added) : "" };
}

/** Jev's question for each citing concept: does this change affect what it says? Pure. */
export function changeAffectsQuestions(n: number): Record<string, Question> {
  const questions: Record<string, Question> = {};
  for (let i = 0; i < n; i++) {
    questions[`affects${i}`] = {
      type: "boolean",
      instructions:
        `The page \`page\` changed: \`change.removed\` is text it no longer has, and ` +
        `\`change.added\` is text it has now. Does this change affect what \`concepts[${i}]\` ` +
        "says, so the concept may now be out of date or wrong?",
      criteria: {
        true: "yes: the change touches a fact, a number, a step, or a name the concept states or relies on",
        false: "no: the change is about something the concept does not say",
      },
    };
  }
  return questions;
}

/**
 * Ask Jev which citing concepts a page's change affects: each with its
 * probability, the ones at AFFECTED or over marked `affected`. Null when Jev
 * could not be asked: the watch then puts them all up for review.
 */
export async function changeAffects(
  page: { title: string; location: string },
  change: Change,
  concepts: WatchConcept[],
  plan?: string,
): Promise<{ id: string; p: number; affected: boolean }[] | null> {
  if (concepts.length === 0) return [];
  const e = await evaluate(
    { page, change, concepts },
    changeAffectsQuestions(concepts.length),
    plan,
  );
  if (!e) return null;
  return concepts.map((c, i) => {
    const p = yes(e, `affects${i}`);
    return { id: c.id, p, affected: p >= AFFECTED };
  });
}

/**
 * After each review, on every plan: Jev's pair screen, review dates,
 * synonyms, see-also pairs, and shelves for concepts with none. Jev only, no
 * generative model; each files proposals a person decides.
 */
async function scheduleScreens(ctx: MutationCtx, ws: Doc<"workspaces">) {
  if (hasAi("eval")) {
    // `ws` was read before this review stamped it: its libroRunAt is the last one.
    await ctx.scheduler.runAfter(0, internal.libro.pairsScreen, {
      workspaceId: ws._id,
      since: ws.libroRunAt ?? 0,
    });
    await ctx.scheduler.runAfter(0, internal.libro.datesScreen, { workspaceId: ws._id });
    await ctx.scheduler.runAfter(0, internal.libro.synonymsScreen, { workspaceId: ws._id });
    const since = ws.libroRunAt ?? 0;
    await ctx.scheduler.runAfter(0, internal.libro.relatedScreen, { workspaceId: ws._id, since });
    await ctx.scheduler.runAfter(0, internal.libro.shelveScreen, { workspaceId: ws._id, since });
  }
}

/** The kinds a person's agent may file: what reading two concepts can show. */
export const AGENT_KINDS = ["merge", "supersede", "deprecate", "synonym"] as const;

/**
 * File a proposal from a person's agent (convex/mcp.ts `propose`): the same
 * shelf and rules as Libro's own. A merge carries the draft the agent wrote
 * for the target, and Jev checks it against its two sources before anyone
 * approves it. Returns the proposal, or null when the same one is already
 * on the shelf.
 */
export async function proposeOnShelf(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  p: {
    kind: (typeof AGENT_KINDS)[number];
    subject: string;
    target?: string;
    reason: string;
    draft?: Draft;
  },
  by: Writer,
): Promise<Id<"proposals"> | null> {
  if (p.kind !== "deprecate" && !p.target) throw new Error(`${p.kind} needs a target`);
  if (p.target === p.subject) throw new Error("subject and target are the same");
  if (p.kind === "merge" && !p.draft) throw new Error("merge needs a draft of the target");
  if (p.draft) {
    const d = p.draft;
    assertNoSecrets(d.title, d.description, d.body, ...(d.tags ?? []));
    if (new TextEncoder().encode(d.body ?? "").length > MAX_BODY_BYTES) {
      throw new Error(`the draft's body is over ${MAX_BODY_BYTES / 1000} KB`);
    }
  }
  if (p.kind !== "synonym") {
    if (!(await getByCid(ctx, ws._id, p.subject)))
      throw new Error(`concept not found: ${p.subject}`);
    if (p.target && !(await getByCid(ctx, ws._id, p.target))) {
      throw new Error(`concept not found: ${p.target}`);
    }
  }
  const id = await fileProposal(ctx, ws._id, p, by);
  if (id && p.kind === "merge") {
    await ctx.scheduler.runAfter(0, internal.libro.checkDraft, { proposalId: id });
    // The agent did the pair's writing: Libro's supersede of it waits behind the merge.
    if (p.target) {
      const client = typeof by === "string" ? undefined : by.client;
      await markPair(ctx, ws._id, p.subject, p.target, { client, at: Date.now() });
    }
  }
  return id;
}

/**
 * Mark the open supersede of a pair (either way round) as done by an agent
 * (it drafted a merge for it), or unmark it (`by` undefined, the merge
 * dismissed): a marked supersede waits behind the merge (openShelf).
 */
async function markPair(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">,
  a: string,
  b: string,
  by: { client?: string; at: number } | undefined,
) {
  for (const [subject, target] of [
    [a, b],
    [b, a],
  ] as const) {
    const o = await ctx.db
      .query("proposals")
      .withIndex("by_workspace_key", (q) =>
        q
          .eq("workspaceId", workspaceId)
          .eq("kind", "supersede")
          .eq("subject", subject)
          .eq("target", target),
      )
      .first();
    if (o?.status !== "open") continue;
    await ctx.db.patch(
      o._id,
      by ? { doneClient: by.client, doneAt: by.at } : { doneClient: undefined, doneAt: undefined },
    );
  }
}

/** The draft of a merge proposal and the two concepts it merges, for the check. */
export const draftSources = internalQuery({
  args: { proposalId: v.id("proposals") },
  handler: async (ctx, { proposalId }) => {
    const p = await ctx.db.get(proposalId);
    if (p?.kind !== "merge" || !p.draft || !p.target) return null;
    const sources = [];
    for (const cid of [p.subject, p.target]) {
      const c = await getConcept(ctx, p.workspaceId, cid);
      if (c) {
        sources.push({
          id: cid,
          title: c.title ?? "",
          description: c.description ?? "",
          body: c.body.slice(0, DRAFT_CUT),
        });
      }
    }
    // The library's plan: a Free library's check bills the free key (ai.ts).
    const plan = (await ctx.db.get(p.workspaceId))?.plan;
    return { draft: p.draft, sources, plan };
  },
});

export const setSupport = internalMutation({
  args: { proposalId: v.id("proposals"), support: v.number() },
  handler: async (ctx, { proposalId, support }) => {
    // Sure when the draft says only what its two concepts say (SURE_SUPPORT).
    if (await ctx.db.get(proposalId)) {
      await ctx.db.patch(proposalId, { support, sure: support >= SURE_SUPPORT });
    }
  },
});

/** The most of a source's body, and of a draft's, the draft check reads. */
export const DRAFT_CUT = 6000;
/** The most parts of a draft the check asks about; the rest join the last. */
export const DRAFT_PARTS = 16;
/** Tries of the draft check when Jev can't be asked, and the wait before each next one. */
const DRAFT_TRIES = 3;
const DRAFT_RETRY_MS = 15 * 60_000;

/**
 * What of a merge draft the check asks about, one part a question: its
 * description, then its body's paragraphs, the body cut as its sources
 * are (DRAFT_CUT). Its title and tags are a catalog record's, not claims
 * to check. Pure.
 */
export function draftParts(draft: { description?: string; body?: string }): string[] {
  const paragraphs = (draft.body ?? "")
    .slice(0, DRAFT_CUT)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const parts = [...(draft.description?.trim() ? [draft.description.trim()] : []), ...paragraphs];
  if (parts.length <= DRAFT_PARTS) return parts;
  return [...parts.slice(0, DRAFT_PARTS - 1), parts.slice(DRAFT_PARTS - 1).join("\n\n")];
}

/**
 * Jev's question about each part of a merge draft (`draft[i]`): does it say
 * only what its two sources say? Leaving something out, or putting it in
 * another order, is not inventing: the check is for what the draft adds or
 * changes, and the person approving sees what a merge drops. Pure.
 */
export function draftQuestions(n: number): Record<string, Question> {
  const q: Record<string, Question> = {};
  for (let i = 0; i < n; i++) {
    q[`part${i}`] = {
      type: "boolean",
      instructions: `Is everything \`draft[${i}]\` says stated in \`sources\`, the two concepts the draft merges?`,
      criteria: {
        true: "it only combines, reorders, or restates what the sources say",
        false: "it adds, changes, or guesses at something neither source says",
      },
    };
  }
  return q;
}

/**
 * How well a draft is supported: its least supported part, since one
 * invented sentence is enough to catch. Null when a part has no answer. Pure.
 */
export function draftSupport(e: Evaluation, n: number): number | null {
  let least = 1;
  for (let i = 0; i < n; i++) {
    if (e.answers[`part${i}`]?.type !== "boolean") return null;
    least = Math.min(least, yes(e, `part${i}`));
  }
  return least;
}

/**
 * Check a merge draft with Jev: does each part say only what its two source
 * concepts say? The lowest probability goes on the proposal and the shelf
 * shows it, so a draft that invents is caught before anyone approves it.
 * The agent only proposes; a person decides. When Jev can't be asked, it
 * tries again later (DRAFT_TRIES, DRAFT_RETRY_MS apart), not in a loop.
 */
export const checkDraft = internalAction({
  args: { proposalId: v.id("proposals"), attempt: v.optional(v.number()) },
  handler: async (ctx, { proposalId, attempt = 1 }) => {
    const found = await ctx.runQuery(internal.libro.draftSources, { proposalId });
    if (!found || found.sources.length < 2) return null;
    const parts = draftParts(found.draft);
    if (parts.length === 0) return null;
    const e = await evaluate(
      { draft: parts, sources: found.sources },
      draftQuestions(parts.length),
      found.plan,
    );
    const support = e ? draftSupport(e, parts.length) : null;
    if (support === null) {
      if (attempt < DRAFT_TRIES) {
        await ctx.scheduler.runAfter(DRAFT_RETRY_MS, internal.libro.checkDraft, {
          proposalId,
          attempt: attempt + 1,
        });
      }
      return null;
    }
    await ctx.runMutation(internal.libro.setSupport, { proposalId, support });
    return support;
  },
});

/** "Review now": run the review for the signed-in user's workspace. */
export const runNow = mutation({
  args: {},
  handler: async (ctx) => {
    const ws = await requireWritableWorkspace(ctx);
    const blocked = cooldownError(ws);
    if (blocked) throw blocked;
    await ctx.db.patch(ws._id, { libroRunAt: Date.now() });
    const proposals = await reviewWorkspace(ctx, ws);
    await scheduleScreens(ctx, ws);
    return { proposals };
  },
});

/**
 * A workspace's open shelf, oldest first: the dashboard's and the agent's
 * (`review_shelf`). Each item says who works it (`route`, routing.ts), what
 * the person is asked to do (`group`), its concept's shelf, whether Libro is
 * sure, and which agent did its part. `all`: also the kinds older callers
 * don't know (related, shelve); without it, they are left out, so a tab
 * from before them shows what it can draw. A supersede an agent drafted a
 * merge for waits behind that merge.
 */
export async function openShelf(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
  opts: { all?: boolean; viewer?: string | null } = {},
) {
  // The oldest OPEN_COUNTED: a shelf longer than that is worked from its
  // oldest. Change requests are read on their own, so none is hidden past it.
  // One sent back waits for its agent, not the person: it isn't on the shelf.
  const changes = (await openChanges(ctx, workspaceId)).filter(
    (r) => r.state !== "changes_requested",
  );
  // A request of several is one item: its first change, its title, and how
  // many changes it holds (the request's page decides them together).
  const batches = new Map<
    string,
    { title: string; rows: Doc<"proposals">[]; asker: string | null }
  >();
  for (const r of changes) {
    if (!r.batch) continue;
    const had = batches.get(r.batch);
    if (had) had.rows.push(r);
    else {
      const b = await ctx.db.get(r.batch);
      batches.set(r.batch, {
        title: b?.title ?? r.reason,
        rows: [r],
        asker: b?.userId ?? r.userId ?? null,
      });
    }
  }
  const rows = [
    ...changes.filter((r) => !r.batch || batches.get(r.batch)?.rows[0] === r),
    ...(await openProposals(ctx, workspaceId)),
  ].filter(
    (r) => (opts.all || !isNewKind(r.kind)) && !(r.kind === "supersede" && r.doneAt !== undefined),
  );
  return rows.map((r) => {
    const group = r.batch ? batches.get(r.batch) : undefined;
    return {
      id: r._id,
      kind: r.kind,
      subject: r.subject,
      target: r.target ?? null,
      reason: group ? `${group.title} (${group.rows.length} changes)` : r.reason,
      by: r.by ?? "libro",
      client: r.client ?? null,
      draft: r.draft ?? null,
      support: r.support ?? null,
      created_at: r._creationTime,
      // The concept's shelf ("" for none); a tag pair is on none (null).
      shelf: r.kind === "synonym" ? null : shelfOf(r.subject),
      route: routeOf(r),
      group: groupOf(r),
      sure: r.sure === true,
      done_by: doneBy(r),
      taken:
        r.takenAt !== undefined
          ? { client: r.takenClient ?? null, by: r.takenBy ?? null, at: r.takenAt }
          : null,
      // A change request: its request (a request of several's id, else the
      // change's), its title, how many changes, the concepts they touch, and
      // whether it's out of date (for the person to reject).
      ...(isChangeKind(r.kind)
        ? {
            request: (r.batch ?? r._id) as string,
            title: group?.title ?? r.reason,
            changes: group?.rows.length ?? 1,
            subjects: group ? group.rows.map((x) => x.subject) : [r.subject],
            // Each change it holds, as the explorer's tree lists them: its id, what
            // it does (add, edit, delete) to which concept, and a new concept's title.
            parts: (group ? group.rows : [r]).map((x) => ({
              id: x._id as string,
              kind: x.kind,
              subject: x.subject,
              title:
                typeof (x.change as { title?: unknown } | undefined)?.title === "string"
                  ? (x.change as { title: string }).title
                  : null,
            })),
            // Whether `opts.viewer` asked for it (theirs to withdraw, not to approve).
            ...(opts.viewer
              ? { yours: ((r.batch ? group?.asker : r.userId) ?? null) === opts.viewer }
              : {}),
            out_of_date: group
              ? group.rows.some((x) => x.state === "out_of_date")
              : r.state === "out_of_date",
          }
        : {}),
    };
  });
}

export type Decision = "approve" | "dismiss" | "verify";

/**
 * A review date a person picked when approving: a real YYYY-MM-DD after
 * today, since a date already reached would read as stale at once. Pure.
 */
export function pickedDate(date: string, now = Date.now()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const ok =
    m &&
    new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toISOString().startsWith(date);
  if (!ok) throw new ConvexError(`${date} is not a date: use YYYY-MM-DD`);
  if (date <= new Date(now).toISOString().slice(0, 10)) {
    throw new ConvexError(`${date} has come already: pick a date after today`);
  }
  return date;
}

/**
 * Approve, dismiss, or verify one proposal: a person's decision, made on the
 * dashboard or by their agent on their say-so (convex/mcp.ts `decide`).
 * Approve applies it and records a revision by its proposer.
 */
export async function decideProposal(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  id: Id<"proposals">,
  decision: Decision,
  /** `viaAgent`: the decision comes through an agent (MCP `decide`, or an agent's token). */
  who: { userId?: string; writer: Writer; viaAgent?: boolean },
  /** A review date in place of the suggested one, on approving a `date` proposal. */
  date?: string,
  /** Why a change request is rejected, for its agent (convex/changes.ts). */
  note?: string,
  /** `quiet`: no decision email for a change request (approveAll sends one per requester). */
  opts: { quiet?: boolean } = {},
): Promise<{ status: string; conflict?: string }> {
  const p = await ctx.db.get(id);
  if (!p || p.workspaceId !== ws._id) throw new Error("proposal not found");
  // A change request (convex/changes.ts): this one change, decided by its
  // rules (who may approve, out of date, the requester told). Dismissing
  // is rejecting, or withdrawing one's own.
  if (isChangeKind(p.kind)) {
    if (decision === "verify") throw new Error("only a stale concept can be verified");
    if (date !== undefined) throw new ConvexError("a date goes only with approving a review date");
    const out = await decideChanges(
      ctx,
      ws,
      { batch: null, rows: [p] },
      decision === "approve" ? "approve" : "reject",
      {
        userId: who.userId,
        client: typeof who.writer === "string" ? undefined : who.writer.client,
        viaAgent: who.viaAgent === true,
      },
      note,
      { quiet: opts.quiet },
    );
    return out;
  }
  // While a library approves changes, those who approve its changes decide
  // Libro's proposals too, on the dashboard: its Admins, and its Editors
  // when they approve too.
  if (ws.approvals) {
    if (who.viaAgent) throw new ConvexError(DECIDE_ON_DASHBOARD);
    const refusal = mayApprove({
      role: who.userId ? await roleIn(ctx, ws, who.userId) : null,
      isRequester: false,
      editorApprovals: ws.editorApprovals === true,
      admins: 1,
    });
    if (refusal) throw new ConvexError(refusal);
  }
  if (checkNote(note) !== undefined) {
    throw new ConvexError("a reason goes only with rejecting a change request");
  }
  if (p.status !== "open") return { status: p.status };
  if (date !== undefined) {
    if (p.kind !== "date" || decision !== "approve") {
      throw new ConvexError("a date goes only with approving a review date");
    }
    pickedDate(date);
  }
  if (decision === "verify") {
    // "Still true": the person checked it. OKF verified by them, and the
    // next review date one cycle out (core markVerified).
    if (p.kind !== "stale") throw new Error("only a stale concept can be verified");
    await update(ctx, ws, p.subject, { verify: true }, who.writer);
  }
  if (decision === "approve") await applyProposal(ctx, ws, p, date, who.userId);
  const status =
    decision === "approve" ? "approved" : decision === "verify" ? "verified" : "dismissed";
  const decided = { decidedAt: Date.now(), decidedBy: who.userId ?? "unknown" };
  // Decided through an agent: which one, for "Claude Code did this".
  const agent =
    who.viaAgent && typeof who.writer !== "string" && who.writer.client
      ? { doneClient: who.writer.client, doneAt: decided.decidedAt }
      : {};
  await ctx.db.patch(id, { status, ...decided, ...agent });
  if (decision === "dismiss" && p.kind === "merge" && p.target) {
    // The merge is off: the pair's supersede, held behind it, is back on the shelf.
    await markPair(ctx, ws._id, p.subject, p.target, undefined);
  }
  if (decision === "approve" && p.kind === "merge") {
    // The merge settles the pair: a screen's supersede of the same two
    // concepts closes with it, approved when it pointed the same way.
    // Looked up by key, either way round, not by reading the shelf.
    for (const [subject, target, status] of [
      [p.subject, p.target, "approved"],
      [p.target, p.subject, "dismissed"],
    ] as const) {
      if (!subject || !target) continue;
      const o = await ctx.db
        .query("proposals")
        .withIndex("by_workspace_key", (q) =>
          q
            .eq("workspaceId", ws._id)
            .eq("kind", "supersede")
            .eq("subject", subject)
            .eq("target", target),
        )
        .first();
      if (o?.status === "open") await ctx.db.patch(o._id, { status, ...decided });
    }
  }
  return { status };
}

/** Approve or dismiss one proposal, on the dashboard; a review date may be changed on approving. */
export const decide = mutation({
  args: {
    id: v.id("proposals"),
    decision: v.union(v.literal("approve"), v.literal("dismiss"), v.literal("verify")),
    date: v.optional(v.string()),
    /** Rejecting a change request: why, for its agent. */
    note: v.optional(v.string()),
  },
  handler: async (ctx, { id, decision, date, note }) => {
    const ws = await requireWritableWorkspace(ctx);
    const userId = await authUserId(ctx);
    const writer = { by: "human", ...(userId ? { userId } : {}) };
    return await decideProposal(
      ctx,
      ws,
      id,
      decision,
      { userId: userId ?? undefined, writer, viaAgent: await viaAgent(ctx) },
      date,
      note,
    );
  },
});

/** Whether the caller is an agent's token (it names its OAuth client, `azp`), not the dashboard. */
async function viaAgent(ctx: QueryCtx): Promise<boolean> {
  return typeof (await ctx.auth.getUserIdentity())?.azp === "string";
}

/**
 * Whether a proposal of Libro's can still be applied as filed: its concepts
 * are there, and a shelve's new id is free. A group approval leaves one that
 * can't, to decide on its own, instead of failing the whole group.
 */
async function stillApplies(ctx: QueryCtx, workspaceId: Id<"workspaces">, p: Doc<"proposals">) {
  const named = ["merge", "supersede", "related", "deprecate", "date", "shelve"];
  if (!named.includes(p.kind)) return true;
  if (!(await getByCid(ctx, workspaceId, p.subject))) return false;
  if (p.kind === "shelve") {
    return !!p.target && !(await getByCid(ctx, workspaceId, shelvedId(p.subject, p.target)));
  }
  if (p.target && p.kind !== "date" && !(await getByCid(ctx, workspaceId, p.target))) return false;
  return true;
}

/** The most of a group "Libro is sure" approves at once that each move or rewrite concepts. */
export const SURE_HEAVY_MAX = 20;
/** Kinds whose approval moves or rewrites concepts: a smaller group at once (SURE_HEAVY_MAX). */
const HEAVY = new Set(["shelve", "merge", "supersede"]);

/**
 * Whether a group may be approved together. The old groups: tag pairs,
 * review dates, and new concepts an agent asked to add, mixed. With
 * `sure`: items Libro is sure of, all of one kind (the dashboard's "Libro
 * is sure" Approve all). Throws the reason when not. Pure.
 */
export function checkGroup(rows: { kind: string; sure?: boolean }[], sure: boolean): void {
  if (!sure) {
    for (const p of rows) {
      if (p.kind !== "synonym" && p.kind !== "date" && p.kind !== "add") {
        throw new ConvexError(
          "only tag pairs, review dates, and new concepts are approved together",
        );
      }
    }
    return;
  }
  const kinds = new Set(rows.map((p) => p.kind));
  if (kinds.size > 1) throw new ConvexError("approve one kind at a time");
  if (rows.some((p) => p.sure !== true)) {
    throw new ConvexError("only what Libro is sure of is approved together this way");
  }
  if (rows.some((p) => isChangeKind(p.kind) || p.kind === "deprecate" || p.kind === "stale")) {
    throw new ConvexError("these are decided one at a time");
  }
  const [kind] = kinds;
  if (kind && HEAVY.has(kind) && rows.length > SURE_HEAVY_MAX) {
    throw new ConvexError(`at most ${SURE_HEAVY_MAX} of these at once`);
  }
}

/**
 * Approve a group at once, on the dashboard: the tag pairs, the review
 * dates as suggested, or new concepts an agent asked to add (a change
 * request whose id was taken meanwhile is left, to decide on its own); or,
 * with `sure`, items of one kind Libro is sure of. Each is decided as one
 * approval would be, with the same role checks (decideProposal). Anything
 * else is decided one at a time. The dashboard stopped offering a bulk
 * approval on 2026-12-02: kept for tabs opened before 2026-12-02; remove
 * it in a later release.
 */
export const approveAll = mutation({
  args: {
    ids: v.array(v.id("proposals")),
    /** Items Libro is sure of, all of one kind (checkGroup). */
    sure: v.optional(v.boolean()),
  },
  handler: async (ctx, { ids, sure }) => {
    if (ids.length > OPEN_COUNTED) throw new ConvexError(`at most ${OPEN_COUNTED} at once`);
    const ws = await requireWritableWorkspace(ctx);
    const userId = await authUserId(ctx);
    const writer = { by: "human", ...(userId ? { userId } : {}) };
    const agent = await viaAgent(ctx);
    const rows: Doc<"proposals">[] = [];
    for (const id of ids) {
      const p = await ctx.db.get(id);
      if (!p || p.workspaceId !== ws._id || p.status !== "open") continue;
      rows.push(p);
    }
    checkGroup(rows, sure === true);
    let approved = 0;
    let left = 0;
    const changes: Doc<"proposals">[] = [];
    for (const p of rows) {
      // A change of a request of several is decided with its request, on its page.
      if (p.batch !== undefined) {
        left += 1;
        continue;
      }
      if (p.kind === "add" && (await conflictFor(ctx, ws, p))) {
        left += 1;
        continue;
      }
      if (!(await stillApplies(ctx, ws._id, p))) {
        left += 1;
        continue;
      }
      const out = await decideProposal(
        ctx,
        ws,
        p._id,
        "approve",
        { userId: userId ?? undefined, writer, viaAgent: agent },
        undefined,
        undefined,
        { quiet: true },
      );
      if (out.status === "approved") {
        approved += 1;
        if (isChangeKind(p.kind)) changes.push(p);
      } else left += 1;
    }
    // One email to each requester for what was approved of theirs.
    await tellApproved(ctx, ws, changes, userId ?? undefined);
    return { approved, left };
  },
});
