/**
 * Jev, TypeSafe's System One model: typed judgments (yes/no probabilities, a
 * choice among named options, a score on a scale) instead of generated text.
 * Many questions about one state cost one request; input tokens only, at a
 * small fraction of an LLM call. librocat's server asks only Jev: it selects
 * and judges, and the writing is the person's own agent's.
 *
 * Every call speaks TypeSafe's API, `POST …/v1/systemone`
 * (https://docs.typesafe.ai/api), which calls a yes/no question a "noul":
 * on librocat.com through the Vercel AI Gateway's TypeSafe-compatible route
 * (https://vercel.com/docs/ai-gateway/sdks-and-apis/typesafe), on a
 * self-hosted librocat with TYPESAFE_API_KEY from TypeSafe itself, or from
 * an open-source System One on a server that speaks that API
 * (LIBROCAT_JEV_URL: Von, Kev, OpenJev, ...). Without any, its judgments are
 * off: no LLM answers in their place.
 */

import { type AiTarget, headers, httpFailure, resolve, thrown } from "./ai";

export type Question =
  | { type: "boolean"; instructions: string; criteria?: { true: string; false: string } }
  | { type: "choice"; instructions: string; criteria: Record<string, string> }
  | { type: "score"; instructions: string; criteria: string[] };

export type Answer =
  | { type: "boolean"; probability: number }
  | { type: "choice"; choice: string; probabilities: Record<string, number> }
  | { type: "score"; score: number; probabilities: Record<string, number> };

export interface Evaluation {
  answers: Record<string, Answer>;
  /** US dollars, as the gateway reports it (0 when it does not say). */
  cost: number;
}

/** Why a request gave no answers: its HTTP status, a timeout, or a reply with none. */
export type Failed = { failed: string };

/**
 * Ask Jev `questions` about `state`, for a library on `plan` (the key its
 * calls use, ai.ts). Null when there is no model for it or the call fails:
 * every caller treats Jev as optional and falls back.
 */
export async function evaluate(
  state: unknown,
  questions: Record<string, Question>,
  plan?: string,
): Promise<Evaluation | null> {
  if (Object.keys(questions).length === 0) return null;
  const e = await tryEvaluate(state, questions, plan);
  return "answers" in e ? e : null;
}

/** `evaluate`, saying why when there are no answers (probe.ts). */
export async function tryEvaluate(
  state: unknown,
  questions: Record<string, Question>,
  plan?: string,
): Promise<Evaluation | Failed> {
  const target = resolve("eval", plan);
  if (!target) return { failed: "no Jev" };
  return await systemOne(target, state, questions);
}

/** Tries of one request when TypeSafe is busy (429) or overloaded (529): the first and two more. */
const TRIES = 3;
/** The longest one wait between tries, and the first one (doubled each try). */
const WAIT_MAX_MS = 8_000;
const WAIT_FIRST_MS = 500;

/**
 * How long to wait before trying a request again, or null when it should
 * not be: only a 429 or 529, as TypeSafe's errors page says (back off and
 * retry), honouring `retry-after` (seconds, or a date) when the reply sends
 * one, else exponential from WAIT_FIRST_MS, never past WAIT_MAX_MS. Pure,
 * exported for tests. Screens fail open past the last try: the caller
 * treats no answers as "ask again later".
 */
export function retryDelay(
  status: number,
  retryAfter: string | null,
  tried: number,
  now = Date.now(),
): number | null {
  if ((status !== 429 && status !== 529) || tried >= TRIES) return null;
  let ms = WAIT_FIRST_MS * 2 ** (tried - 1);
  if (retryAfter) {
    const secs = Number(retryAfter);
    const at = Date.parse(retryAfter);
    if (Number.isFinite(secs)) ms = secs * 1000;
    else if (Number.isFinite(at)) ms = at - now;
  }
  return Math.min(Math.max(0, ms), WAIT_MAX_MS);
}

/**
 * One request to a System One over TypeSafe's API: the gateway's TypeSafe
 * route, TypeSafe's own, or the operator's server (ai.ts resolve).
 */
async function systemOne(
  t: AiTarget,
  state: unknown,
  questions: Record<string, Question>,
): Promise<Evaluation | Failed> {
  const body = JSON.stringify({
    model: t.model,
    state,
    questions: typesafeQuestions(questions),
    // At the gateway: zero data retention, from TypeSafe itself only (not a
    // reseller route): neither the gateway nor TypeSafe keeps the request
    // past answering, nor trains on it. No extra cost on Vercel Pro. With
    // no such route, the gateway answers 400 and the caller retries later.
    ...(t.gateway
      ? { providerOptions: { gateway: { zeroDataRetention: true, only: ["typesafe-ai"] } } }
      : {}),
  });
  const via = t.gateway ? "gateway" : t.local ? "local" : "typesafe";
  try {
    for (let tried = 1; ; tried++) {
      const res = await fetch(`${t.base}/systemone`, {
        method: "POST",
        headers: headers(t),
        body,
        signal: AbortSignal.timeout(t.local ? 120_000 : 20_000),
      });
      if (!res.ok) {
        const wait = retryDelay(res.status, res.headers.get("retry-after"), tried);
        console.warn(JSON.stringify({ jev: { status: res.status, via, tried } }));
        if (wait === null) return { failed: await httpFailure(res) };
        await res.text().catch(() => "");
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      const reply = (await res.json()) as Record<string, unknown> & {
        model?: string;
        provider_metadata?: { gateway?: { cost?: string } };
        providerMetadata?: { gateway?: { cost?: string } };
      };
      const answers = fromTypeSafe(answersOf(reply));
      if (Object.keys(answers).length === 0) return { failed: "a reply with no answers" };
      // The model that answered, as the reply names it: an alias can move to
      // a new version with no change here (https://docs.typesafe.ai/models).
      // Self-hosted with TypeSafe's key, TypeSafe bills the key's owner.
      const meta = reply.provider_metadata ?? reply.providerMetadata;
      const cost = t.gateway ? Number(meta?.gateway?.cost ?? 0) : 0;
      console.log(JSON.stringify({ jev: { model: reply.model ?? null, via, cost } }));
      return { answers, cost };
    }
  } catch (e) {
    return { failed: thrown(e) };
  }
}

/** Jev's questions as TypeSafe's API takes them: a yes/no question is a "noul". Pure, exported for tests. */
export function typesafeQuestions(questions: Record<string, Question>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(questions).map(([id, q]) => [
      id,
      q.type === "boolean" ? { ...q, type: "noul" } : q,
    ]),
  );
}

/**
 * A `/v1/systemone` reply's answers: TypeSafe's `answers` map, or the same
 * answers grouped by type (`nouls`, `choices`, `scores`), as some servers
 * that speak the API send them.
 */
export function answersOf(reply: Record<string, unknown>): Record<string, unknown> {
  if (reply.answers && typeof reply.answers === "object") {
    return reply.answers as Record<string, unknown>;
  }
  const out: Record<string, unknown> = {};
  for (const [group, type] of [
    ["nouls", "noul"],
    ["choices", "choice"],
    ["scores", "score"],
  ] as const) {
    const g = reply[group];
    if (!g || typeof g !== "object") continue;
    for (const [id, a] of Object.entries(g as Record<string, object>)) out[id] = { type, ...a };
  }
  return out;
}

/** TypeSafe's answers in librocat's shape, leaving out any other. Pure, exported for tests. */
export function fromTypeSafe(answers: Record<string, unknown>): Record<string, Answer> {
  const out: Record<string, Answer> = {};
  for (const [id, a] of Object.entries(answers)) {
    const r = (a ?? {}) as {
      type?: string;
      noul?: unknown;
      choice?: unknown;
      score?: unknown;
      probabilities?: Record<string, number>;
    };
    const probabilities = r.probabilities ?? {};
    if (r.type === "noul" && typeof r.noul === "number") {
      out[id] = { type: "boolean", probability: r.noul };
    } else if (r.type === "choice" && typeof r.choice === "string") {
      out[id] = { type: "choice", choice: r.choice, probabilities };
    } else if (r.type === "score" && typeof r.score === "number") {
      out[id] = { type: "score", score: r.score, probabilities };
    }
  }
  return out;
}

/** A boolean answer's probability, or 0 when the answer is missing or not boolean. */
export const yes = (e: Evaluation, id: string): number => {
  const a = e.answers[id];
  return a?.type === "boolean" ? a.probability : 0;
};
