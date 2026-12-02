/**
 * Ask Libro: a question in plain words in, the concept and passage that
 * answer it out, with how sure Libro is ("Libro is 91% sure"). It is the
 * reference interview done by a librarian who reads fast and writes
 * nothing: word search finds the candidates, and Jev, in one typed request,
 * judges which concept answers and picks the passage that does. Selection,
 * not generation: the passage is copied from the concept, never written.
 *
 *   1. prepare (a mutation, counted as one call): the question's content
 *      words search the library (model.ts search: stems, the thesaurus, the
 *      shelf), at most ASK_CANDIDATES concepts, plus the concept that
 *      answered the same question before (the ready-reference file). Code
 *      cuts each into passages, the PASSAGES_PER_CONCEPT that share most of
 *      the question's words, PASSAGE_CHARS each. A question Libro answered
 *      in the last REUSE_DAYS, whose answer hasn't changed since, gets that
 *      answer again for free. One credit is spent (index credits, model.ts
 *      spendCredits), from at most half the month's included credits, as a
 *      file's reads are, so cataloging keeps its share; then pay-as-you-go.
 *   2. Jev: a yes/no question per concept (does it answer?), and one choice
 *      among all the passages, with "none". The yes/no answers decide
 *      whether anything answers (TypeSafe's advice: "none of the above"
 *      alone is unreliable); the passage is the likeliest of the winner's.
 *   3. record: the question goes in the ready-reference file with Libro's
 *      verdict (`questions.libro`). No answer is a gap: Needs you lists it
 *      for an agent to fill (reference.ts unanswered). Jev unreachable: the
 *      credit comes back and the word hits are the answer.
 *
 * The same request also asks whether the question is about the library
 * itself rather than its content (what waits, what changed, where something
 * is, who wrote it, its numbers): then code answers from records instead
 * (convex/librarian.ts), and nothing goes in the ready-reference file. Every
 * reply says what Libro understood (`understood`) and what kind it is
 * (`kind`: answer, list, place, stats, none). One credit either way.
 *
 * A question carrying a key or a token is never sent to Jev, nor kept: it
 * is answered by words alone. Plain word search (`search`) stays free.
 */

import { findSecret, isStale, stem } from "@librocat/core/format";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { type ActionCtx, internalMutation, type MutationCtx } from "./_generated/server";
import { hasAi } from "./ai";
import { type Evaluation, evaluate, type Question, yes } from "./jev";
import {
  type Candidates,
  candidatesOf,
  decide,
  type List,
  librarianQuestions,
  librarianState,
  offsetOf,
  type Place,
  planOf,
  type Report,
  type Stats,
  type Understood,
  understand,
  understoodOf,
} from "./librarian";
import * as model from "./model";
import { type Asker, foldQuestion, logQuestion, readyReference } from "./reference";

/** Concepts Libro reads for one question, passages each, and characters a passage. */
export const ASK_CANDIDATES = 8;
export const PASSAGES_PER_CONCEPT = 3;
export const PASSAGE_CHARS = 600;
/** How sure Libro must be that a concept answers: to answer, and to name it as a maybe. */
export const ANSWERS = 0.7;
export const MAYBE = 0.3;
/** An answer Libro gave is given again, free, this long, while its concept is unchanged. */
export const REUSE_DAYS = 30;
const DAY = 86_400_000;
/** The longest question Libro reads (the ready-reference file keeps as much). */
export const QUESTION_MAX = 300;
/** Runners-up and maybes returned. */
const OTHERS = 3;

/** One concept as Libro reads it for a question, and what the answer shows of it. */
export type AskConcept = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  passages: string[];
  stale: boolean;
  verified: boolean;
};

/** A word search hit (model.ts search), as `results` returns them. */
type Hit = Awaited<ReturnType<typeof model.search>>[number];

export type AskAnswer = {
  id: string;
  title: string;
  passage: string;
  probability: number;
  /** "Libro is 91% sure": what to tell the person. */
  sure: string;
  stale: boolean;
  verified: boolean;
};
type Other = { id: string; title: string; probability: number };

export type AskResult = {
  question: string;
  answer: AskAnswer | null;
  /** No answer, but these may: Libro is between MAYBE and ANSWERS sure. */
  maybe: Other[];
  /** With an answer, the next likeliest (MAYBE or more). */
  runners_up: Other[];
  /** What the words found, as `search` returns it. */
  results: Hit[];
  /** Libro found no answer: the question waits in Needs you for an agent to fill. */
  gap: boolean;
  /** Libro answered the same question before, and its answer hasn't changed: no credit spent. */
  reused?: true;
  /** Answered by words alone: a key in the question, no credit left, or Libro unavailable. */
  fallback?: "words" | "no_credits" | "libro_unavailable";
  /**
   * What the reply is: Ask's `answer` (the fields above), or a librarian's
   * report from the library's records (librarian.ts): a `list`, a `place`,
   * `stats`, or `none` with a `hint`.
   */
  kind: "answer" | "list" | "place" | "stats" | "none";
  /** What Libro understood the question to ask, and how sure: "Libro understood: changes by Maya, last week". */
  understood: Understood;
  list?: List;
  place?: Place;
  stats?: Stats;
  hint?: string;
};

/** What Libro understood when it answered as Ask (`p`: how sure; 0 when Libro didn't read it). Pure. */
export const asContent = (p = 0): Understood => ({
  intent: "content",
  probability: round(p),
  line: "a question for the concepts",
});

/**
 * A librarian's report as Ask's reply: the report's fields, and Ask's own
 * left empty but for `answer`, the concept that answers it when one does
 * (70% or more, from the same request): "where is the rollback runbook?"
 * gets the place, and the runbook underneath. Pure.
 */
export function reportReply(
  base: { question: string; results: Hit[] },
  report: Report,
  understood: Understood,
  answer: AskAnswer | null = null,
): AskResult {
  return {
    ...base,
    answer,
    maybe: [],
    runners_up: [],
    gap: false,
    ...report,
    understood,
  };
}

// ---- passages, cut by code -------------------------------------------------

/** The question's content words (reference.ts foldQuestion): what search and passage scoring use. Pure. */
export const contentWords = (question: string): string[] =>
  foldQuestion(question).split(" ").filter(Boolean);

/**
 * A text's blocks: paragraphs (a heading joins the paragraph after it), a
 * long one cut at sentence ends, a long sentence cut at `size`. Pure.
 */
export function blocksOf(text: string, size = PASSAGE_CHARS): string[] {
  const paras = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const joined: string[] = [];
  for (const p of paras) {
    const last = joined[joined.length - 1];
    if (last !== undefined && /^#{1,6}\s/.test(last) && !last.includes("\n")) {
      joined[joined.length - 1] = `${last}\n${p}`;
    } else joined.push(p);
  }
  const out: string[] = [];
  for (const p of joined) {
    if (p.length <= size) {
      out.push(p);
      continue;
    }
    let cur = "";
    for (const sentence of p.match(/[^.!?\n]+[.!?]*\s*|\n/g) ?? [p]) {
      if (cur && cur.length + sentence.length > size) {
        out.push(cur.trim());
        cur = "";
      }
      cur += sentence;
      while (cur.length > size) {
        out.push(cur.slice(0, size).trim());
        cur = cur.slice(size);
      }
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out.filter(Boolean);
}

/**
 * The passages of a concept worth showing Jev for a question: its blocks
 * that share the most of the question's words (stemmed), at most `max`, in
 * the order the concept has them. A concept with no body offers its
 * description. Pure.
 */
export function passagesOf(
  body: string,
  question: string,
  fallback = "",
  max = PASSAGES_PER_CONCEPT,
  size = PASSAGE_CHARS,
): string[] {
  const blocks = blocksOf(body, size);
  if (blocks.length === 0) return fallback.trim() ? [fallback.trim().slice(0, size)] : [];
  const want = new Set(contentWords(question).map(stem));
  const scored = blocks.map((b, i) => {
    const words = new Set(
      b
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean)
        .map(stem),
    );
    let score = 0;
    for (const w of want) if (words.has(w)) score += 1;
    return { b, i, score };
  });
  return scored
    .sort((x, y) => y.score - x.score || x.i - y.i)
    .slice(0, max)
    .sort((x, y) => x.i - y.i)
    .map((x) => x.b);
}

// ---- Jev's questions -------------------------------------------------------

/** Where each `p<k>` option of the passage choice points: concept `c`, its passage `j`. */
export type PassageIndex = { c: number; j: number }[];

/** What Jev reads: the question and each concept's record and passages. Pure. */
export function askState(question: string, concepts: AskConcept[]) {
  return {
    question,
    concepts: concepts.map(({ title, description, tags, passages }) => ({
      title,
      description,
      tags,
      passages,
    })),
  };
}

/**
 * One yes/no question per concept (does it answer?) and one choice among
 * every passage, plus none (which passage answers?). Pure.
 */
export function askQuestions(concepts: AskConcept[]): {
  questions: Record<string, Question>;
  index: PassageIndex;
} {
  const questions: Record<string, Question> = {};
  concepts.forEach((_, i) => {
    questions[`answers${i}`] = {
      type: "boolean",
      instructions:
        `Does \`concepts[${i}]\` answer \`question\`, so that someone who reads it has the ` +
        "answer they asked for?",
      criteria: {
        true:
          "it gives what the question asks for (the fact, the steps, the decision, or the " +
          "reason), even when it says it in other words than the question",
        false:
          "it is on the same topic, or mentions the words, but does not give what the question asks",
      },
    };
  });
  const index: PassageIndex = [];
  const criteria: Record<string, string> = {};
  concepts.forEach((c, i) => {
    c.passages.forEach((p, j) => {
      criteria[`p${index.length}`] = p;
      index.push({ c: i, j });
    });
  });
  if (index.length > 0) {
    criteria.none = "none of these passages answers the question";
    questions.passage = {
      type: "choice",
      instructions: "Which passage answers `question`? Each comes from one of `concepts`.",
      criteria,
    };
  }
  return { questions, index };
}

/** Jev's verdict: each concept's probability that it answers, and the passage it picked for each. */
export type AskOutcome = { p: number[]; passage: (number | null)[] };

/**
 * Read Jev's answers: each concept's probability, and for each concept its
 * likeliest passage by the passage choice (its first when the choice put
 * nothing on any of them). Pure.
 */
export function readAsk(e: Evaluation, n: number, index: PassageIndex): AskOutcome {
  const p = Array.from({ length: n }, (_, i) => yes(e, `answers${i}`));
  const choice = e.answers.passage;
  const probs = choice?.type === "choice" ? (choice.probabilities ?? {}) : {};
  const passage: (number | null)[] = Array.from({ length: n }, () => null);
  const best: number[] = Array.from({ length: n }, () => -1);
  index.forEach(({ c, j }, k) => {
    const q = probs[`p${k}`] ?? (choice?.type === "choice" && choice.choice === `p${k}` ? 1 : 0);
    if (q > (best[c] ?? -1)) {
      best[c] = q;
      passage[c] = j;
    }
  });
  return { p, passage };
}

/** "Libro is 91% sure". Pure. */
export const sureText = (p: number) => `Libro is ${Math.round(p * 100)}% sure`;

/** The answer, maybes, and runners-up from Jev's verdict. Pure. */
export function verdictOf(concepts: AskConcept[], outcome: AskOutcome) {
  const ranked = concepts.map((c, i) => ({ c, i, p: outcome.p[i] ?? 0 })).sort((a, b) => b.p - a.p);
  const top = ranked[0];
  const other = (x: { c: AskConcept; p: number }): Other => ({
    id: x.c.id,
    title: x.c.title,
    probability: round(x.p),
  });
  if (top && top.p >= ANSWERS) {
    const j = outcome.passage[top.i] ?? 0;
    return {
      answer: {
        id: top.c.id,
        title: top.c.title,
        passage: top.c.passages[j] ?? top.c.passages[0] ?? top.c.description,
        probability: round(top.p),
        sure: sureText(top.p),
        stale: top.c.stale,
        verified: top.c.verified,
      } satisfies AskAnswer,
      maybe: [] as Other[],
      runners_up: ranked
        .slice(1)
        .filter((x) => x.p >= MAYBE)
        .slice(0, OTHERS)
        .map(other),
      ranked: ranked.map((x) => x.c.id),
      best: top.p,
    };
  }
  return {
    answer: null,
    maybe: ranked
      .filter((x) => x.p >= MAYBE)
      .slice(0, OTHERS)
      .map(other),
    runners_up: [] as Other[],
    ranked: ranked.map((x) => x.c.id),
    best: top?.p ?? 0,
  };
}

const round = (p: number) => Math.round(p * 100) / 100;

/**
 * Whether an earlier asking's answer can be given again: Libro answered
 * it (ANSWERS or more), within REUSE_DAYS, and its concept hasn't changed
 * since. Pure.
 */
export function reusable(
  asked: { _creationTime: number; libro?: { cid?: string; p: number } },
  changedAt: number | null,
  now = Date.now(),
): boolean {
  const l = asked.libro;
  if (!l?.cid || l.p < ANSWERS || changedAt === null) return false;
  if (now - asked._creationTime > REUSE_DAYS * DAY) return false;
  return changedAt <= asked._creationTime;
}

// ---- prepare, Jev, record --------------------------------------------------

/** What the action takes to Jev: the candidates, the credit spent, who asked. */
export type AskJob = {
  workspaceId: Id<"workspaces">;
  question: string;
  asker: Asker;
  plan: string;
  spent: { kind: "credit" | "overage"; period: string };
  candidates: AskConcept[];
  results: Hit[];
  /** What the librarian's questions offer (librarian.ts candidatesOf). */
  librarian?: Candidates;
  /** The asker's minutes east of UTC, for "today" and "last week". */
  offset?: number;
  /** The shelf the caller scoped the question to. */
  shelf?: string;
};

export type Prepared = { done: AskResult } | { job: AskJob };

const changedAt = (d: Doc<"concepts">) => d.updatedAt ?? d._creationTime;

/** A candidate as Libro reads it: its record, and its passages for the question. */
async function candidateOf(
  ctx: MutationCtx,
  ws: Id<"workspaces">,
  doc: Doc<"concepts">,
  question: string,
): Promise<AskConcept> {
  const body = (await model.bodyOf(ctx, ws, doc.cid))?.body ?? "";
  const fm = (doc.frontmatter ?? {}) as Record<string, unknown>;
  return {
    id: doc.cid,
    title: doc.title ?? doc.cid,
    description: doc.description ?? "",
    tags: doc.tags,
    passages: passagesOf(body, question, doc.description ?? doc.title ?? ""),
    stale: isStale(fm.stale_after),
    verified: Array.isArray(fm.verified) ? fm.verified.length > 0 : !!fm.verified,
  };
}

/** Ask's word hits for a question: its content words, searched. */
export async function askHits(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  question: string,
  shelf?: string,
): Promise<Hit[]> {
  const words = contentWords(question).join(" ") || question;
  return await model.search(ctx, ws._id, { query: words, shelf, limit: ASK_CANDIDATES });
}

/** What the one request reads: Ask's candidates with their passages, and the librarian's. */
export async function askCandidates(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  question: string,
  docs: Doc<"concepts">[],
): Promise<{ candidates: AskConcept[]; librarian: Candidates }> {
  const candidates: AskConcept[] = [];
  for (const d of docs) candidates.push(await candidateOf(ctx, ws._id, d, question));
  const librarian = await candidatesOf(
    ctx,
    ws,
    candidates.map(({ id, title, description }) => ({ id, title, description })),
  );
  return { candidates, librarian };
}

/**
 * Step 1, inside the caller's counted mutation (convex/mcp.ts and
 * dashboard.ts askPrepare, which check who may read the library): search,
 * reuse, the credit, the candidates. What needs no Jev is answered here.
 */
export async function prepareAsk(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  asker: Asker,
  args: { question: string; shelf?: string; offset?: number },
): Promise<Prepared> {
  const question = args.question.trim().replace(/\s+/g, " ").slice(0, QUESTION_MAX);
  if (!question) throw new Error("ask a question: it is empty");
  const hits = await askHits(ctx, ws, question, args.shelf);
  const base = {
    question,
    maybe: [],
    runners_up: [],
    results: hits,
    kind: "answer" as const,
    understood: asContent(),
  };
  const byWords = (fallback: AskResult["fallback"]): AskResult => ({
    ...base,
    answer: null,
    gap: hits.length === 0,
    fallback,
  });
  // A key or token in the question: never sent to Jev, nor kept.
  if (findSecret(question)) return { done: byWords("words") };
  const log = (
    libro?: { cid?: string; p: number; passage?: string },
    ids = hits.map((h) => h.id),
  ) => logQuestion(ctx, ws._id, question, ids, asker, libro);

  // The same question, answered by Libro lately, its answer unchanged: free.
  const key = foldQuestion(question);
  const earlier = await ctx.db
    .query("questions")
    .withIndex("by_workspace_key", (q) => q.eq("workspaceId", ws._id).eq("key", key))
    .order("desc")
    .take(20);
  for (const asked of earlier) {
    const cid = asked.libro?.cid;
    if (!cid) continue;
    const doc = await model.getByCid(ctx, ws._id, cid);
    if (!doc || doc.status === "deprecated" || !reusable(asked, changedAt(doc))) break;
    const c = await candidateOf(ctx, ws._id, doc, question);
    const p = asked.libro?.p ?? ANSWERS;
    await log({ cid, p, passage: asked.libro?.passage }, [cid, ...hits.map((h) => h.id)]);
    return {
      done: {
        ...base,
        answer: {
          id: cid,
          title: c.title,
          passage: asked.libro?.passage ?? c.passages[0] ?? c.description,
          probability: round(p),
          sure: sureText(p),
          stale: c.stale,
          verified: c.verified,
        },
        gap: false,
        reused: true,
        understood: asContent(p),
      },
    };
  }

  // The candidates: live hits, and what answered this question before.
  const docs: Doc<"concepts">[] = [];
  for (const h of hits) {
    if (docs.length === ASK_CANDIDATES) break;
    if (h.status === "deprecated") continue;
    const d = await model.getByCid(ctx, ws._id, h.id);
    if (d) docs.push(d);
  }
  const before = await readyReference(ctx, ws._id, key);
  if (before && !docs.some((d) => d.cid === before)) {
    const d = await model.getByCid(ctx, ws._id, before);
    if (d && d.status !== "deprecated") {
      if (docs.length === ASK_CANDIDATES) docs.pop();
      docs.unshift(d);
    }
  }
  // Nothing to read is no longer a free gap: the question may be about the
  // library itself, which only the request can tell.
  if (!hasAi("eval")) {
    await log();
    return { done: byWords("libro_unavailable") };
  }
  const spent = await model.spendCredits(ctx, ws, 1, {
    includedUpTo: model.includedIndexCredits(ws.plan) / 2,
  });
  if (!spent) {
    await log();
    return { done: byWords("no_credits") };
  }
  const { candidates, librarian } = await askCandidates(ctx, ws, question, docs);
  return {
    job: {
      workspaceId: ws._id,
      question,
      asker,
      plan: ws.plan,
      spent: { kind: spent.kind, period: spent.period },
      candidates,
      results: hits,
      librarian,
      ...(args.offset !== undefined ? { offset: offsetOf(args.offset) } : {}),
      ...(args.shelf ? { shelf: args.shelf } : {}),
    },
  };
}

/** Step 3: the question in the ready-reference file with Libro's verdict; the credit back when Jev couldn't be asked. */
export const record = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    question: v.string(),
    results: v.array(v.string()),
    asker: v.object({ userId: v.optional(v.string()), client: v.optional(v.string()) }),
    libro: v.optional(
      v.object({ cid: v.optional(v.string()), p: v.number(), passage: v.optional(v.string()) }),
    ),
    refund: v.optional(
      v.object({ kind: v.union(v.literal("credit"), v.literal("overage")), period: v.string() }),
    ),
  },
  handler: async (ctx, { workspaceId, question, results, asker, libro, refund }) => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return null;
    if (refund) await model.refundCredit(ctx, ws, refund.kind, refund.period);
    await logQuestion(ctx, workspaceId, question, results, asker, libro);
    return null;
  },
});

/** Every question of one ask: Ask's own, and the librarian's when the job carries its candidates. Pure. */
export function askAll(job: Pick<AskJob, "question" | "candidates" | "librarian">) {
  const { questions, index } = askQuestions(job.candidates);
  const state = askState(job.question, job.candidates);
  if (!job.librarian) return { state, questions, index };
  return {
    state: { ...state, ...librarianState(job.librarian) },
    questions: { ...questions, ...librarianQuestions(job.librarian) },
    index,
  };
}

/**
 * Steps 2 and 3, in the caller's action (convex/mcp.ts ask, dashboard.ts
 * ask): one Jev request, then the record, or the librarian's report from
 * records (librarian.ts answer). Jev unreachable: the credit comes back,
 * and the words answer.
 */
export async function runAsk(ctx: ActionCtx, prepared: Prepared): Promise<AskResult> {
  if ("done" in prepared) return prepared.done;
  const { job } = prepared;
  const { state, questions, index } = askAll(job);
  const e = await evaluate(state, questions, job.plan);
  const base = { question: job.question, results: job.results };
  if (!e) {
    await ctx.runMutation(internal.ask.record, {
      workspaceId: job.workspaceId,
      question: job.question,
      results: job.results.map((h) => h.id),
      asker: job.asker,
      refund: job.spent,
    });
    return {
      ...base,
      answer: null,
      maybe: [],
      runners_up: [],
      gap: job.results.length === 0,
      fallback: "libro_unavailable",
      kind: "answer",
      understood: asContent(),
    };
  }
  const v = verdictOf(job.candidates, readAsk(e, job.candidates.length, index));
  const u = job.librarian ? understand(e, job.librarian) : null;
  const d = u ? decide(u, v.best, MAYBE) : null;
  if (u && d) {
    if (d.intent !== "content") {
      const understood = understoodOf(u, d, job.shelf);
      const plan = planOf(d.intent, u, {
        offset: job.offset,
        me: job.asker.userId,
        scope: job.shelf,
      });
      // Not a question for the concepts: nothing goes in the ready-reference file.
      const report: Report =
        plan.reader === "none"
          ? { kind: "none", hint: plan.hint }
          : await ctx.runMutation(internal.librarian.answer, {
              workspaceId: job.workspaceId,
              plan,
              question: job.question,
              ...(job.asker.userId ? { userId: job.asker.userId } : {}),
              hits: job.results.map((h) => h.id),
              ...(job.offset !== undefined ? { offset: job.offset } : {}),
            });
      return reportReply(base, report, understood, v.answer);
    }
  }
  await ctx.runMutation(internal.ask.record, {
    workspaceId: job.workspaceId,
    question: job.question,
    results: v.ranked,
    asker: job.asker,
    libro: v.answer
      ? { cid: v.answer.id, p: v.answer.probability, passage: v.answer.passage.slice(0, 2000) }
      : { p: round(v.best) },
  });
  const understood = u && d ? understoodOf(u, d) : asContent(v.best);
  return {
    ...base,
    answer: v.answer,
    maybe: v.maybe,
    runners_up: v.runners_up,
    gap: v.answer === null,
    kind: "answer",
    understood,
  };
}
