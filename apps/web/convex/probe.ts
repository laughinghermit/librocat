/**
 * librocat's model, checked: Jev, or the System One in its place (ai.ts).
 * What it runs on, then one small real call, on fixed text, never a
 * library's: a few hundred tokens.
 *
 *   pnpm exec convex run probe:models                   # librocat.com, or a dev deployment
 *   pnpm exec convex run probe:models '{"calls": false}'   # what it runs on, no call
 *   pnpm exec convex run probe:judge                    # how well the System One does librocat's jobs
 */

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalAction, internalMutation } from "./_generated/server";
import { inUse, modelsInUse } from "./ai";
import { askAll, askCandidates, askHits, MAYBE, readAsk, verdictOf } from "./ask";
import type { Concept } from "./indexation";
import { type Question, tryEvaluate, yes } from "./jev";
import { judgeAll, tally } from "./judgeCases";
import { decide, understand } from "./librarian";
import { getByCid } from "./model";

export const models = internalAction({
  args: { calls: v.optional(v.boolean()) },
  handler: async (_ctx, { calls = true }) => {
    if (!calls) return modelsInUse();
    return { jev: await checkJev() };
  },
});

/** A concept for Jev to read. */
const NOTE: Concept = {
  type: "Reference",
  title: "Staging database",
  description: null,
  tags: [],
  body:
    "The staging database runs Postgres 16 in us-east-1. It is restored from the " +
    "production snapshot every Sunday at 02:00 UTC, so changes made there last a week at most.",
};

/** A claim the note makes (Postgres) and one it doesn't (MySQL): Jev should answer near 1, then near 0. */
const CLAIMS: Record<string, Question> = {
  postgres: {
    type: "boolean",
    instructions: "Does the concept say the staging database runs Postgres?",
  },
  mysql: {
    type: "boolean",
    instructions: "Does the concept say the staging database runs MySQL?",
  },
};

async function timed<T>(call: () => Promise<T>): Promise<[T, number]> {
  const started = Date.now();
  const result = await call();
  return [result, Date.now() - started];
}

/** Jev judges both claims. */
async function checkJev() {
  const role = inUse("eval");
  if ("off" in role) return role;
  const [r, ms] = await timed(() => tryEvaluate({ concept: NOTE }, CLAIMS));
  if ("failed" in r) return { ...role, ms, ...failure(r.failed) };
  const round = (x: number) => Math.round(x * 100) / 100;
  const judged = { postgres: round(yes(r, "postgres")), mysql: round(yes(r, "mysql")) };
  return { ...role, ms, ok: true, judged };
}

/** The usual causes of a failure, and what to check. */
const HINTS: [RegExp, string][] = [
  [/^HTTP 40[13]/, "check the key"],
  [/^HTTP 404/, "check the model's name, and that the URL ends in /v1"],
  [
    /fetch failed|ECONNREFUSED|ENOTFOUND|EAI_AGAIN/,
    "Convex can't reach the URL: check it, and that the model's server is running",
  ],
  [/TimeoutError/, "no answer in time: a local model may still be loading, so run it again"],
];

function failure(failed: string): { failed: string; hint?: string } {
  const hint = HINTS.find(([cause]) => cause.test(failed))?.[1];
  return { failed, ...(hint ? { hint } : {}) };
}

/**
 * How well this deployment's System One (Jev, or a server that speaks
 * TypeSafe's API) does librocat's jobs: librocat's own labeled questions
 * (judgeCases.ts), scored at the product's thresholds, family by family.
 * Sixty-seven requests on made-up text (41 of them the librarian's desk:
 * 27 tuned on, 8 held out, 6 on a nested library). `{"only":"desk"}` runs
 * only the desk's.
 */
export const judge = internalAction({
  args: { only: v.optional(v.literal("desk")) },
  handler: async (_ctx, { only }) => {
    const role = inUse("eval");
    if ("off" in role) return role;
    const started = Date.now();
    let failed: string | undefined;
    const scores = await judgeAll(async (state, questions) => {
      const r = await tryEvaluate(state, questions);
      if ("failed" in r) {
        failed ??= r.failed;
        return null;
      }
      return r;
    }, only);
    return {
      ...role,
      ms: Date.now() - started,
      ...tally(scores),
      ...(failed ? failure(failed) : {}),
    };
  },
});

/**
 * The desk on a real library (LIBROCAT_E2E=1 only): what Ask's word search
 * and the librarian offer for `question`, and Jev's every answer, with what
 * `understand` and `decide` make of them. Titles, ids, and folder paths
 * only, never a concept's text. One Jev request, no credit, nothing kept:
 *
 *   pnpm exec convex run probe:desk '{"workspaceId":"…","question":"where is …"}'
 */
export const deskPrepare = internalMutation({
  args: { workspaceId: v.id("workspaces"), question: v.string() },
  handler: async (ctx, { workspaceId, question }) => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) throw new Error("no such library");
    const hits = await askHits(ctx, ws, question);
    const docs: Doc<"concepts">[] = [];
    for (const h of hits) {
      if (h.status === "deprecated") continue;
      const d = await getByCid(ctx, ws._id, h.id);
      if (d) docs.push(d);
    }
    return { hits: hits.map((h) => h.id), ...(await askCandidates(ctx, ws, question, docs)) };
  },
});

export const desk = internalAction({
  args: { workspaceId: v.id("workspaces"), question: v.string() },
  handler: async (ctx, { workspaceId, question }): Promise<Record<string, unknown>> => {
    if (process.env.LIBROCAT_E2E !== "1") {
      throw new Error("probe:desk is off: set LIBROCAT_E2E=1 on a dev deployment");
    }
    const p = await ctx.runMutation(internal.probe.deskPrepare, { workspaceId, question });
    const { state, questions, index } = askAll({ question, ...p });
    const e = await tryEvaluate(state, questions);
    if ("failed" in e) return { failed: e.failed };
    const verdict = verdictOf(p.candidates, readAsk(e, p.candidates.length, index));
    const u = understand(e, p.librarian);
    const d = decide(u, verdict.best, MAYBE);
    const pct = (x: number) => Math.round(100 * x);
    const answers: Record<string, unknown> = {};
    for (const [id, a] of Object.entries(e.answers)) {
      if (/^passage/.test(id)) continue;
      if (a.type === "boolean") answers[id] = pct(a.probability);
      else if (a.type === "choice") {
        answers[id] = Object.entries(a.probabilities ?? {})
          .sort((x, y) => y[1] - x[1])
          .slice(0, 3)
          .map(([k, q]) => `${k} ${pct(q)}`)
          .join(", ");
      }
    }
    return {
      question,
      decided: `${d.intent} ${pct(d.p)}`,
      answer: verdict.answer ? `${verdict.answer.id} ${pct(verdict.answer.probability)}` : null,
      hits: p.hits,
      concepts: p.librarian.concepts.map((c, i) => `c${i} ${c.id}: ${c.title}`),
      folders: p.librarian.folders.map((f, i) => `f${i} ${f.path}`),
      understood: u,
      answers,
    };
  },
});
