/**
 * Ask Libro (convex/ask.ts): how code cuts a concept into passages, the
 * questions Jev is asked and how its answers become the answer, a maybe,
 * or a gap, when an earlier answer is given again, and the paths a question
 * takes before Jev (a key in it, reuse, nothing found, no Libro, no credit)
 * and after (Jev down: the credit back). Over stand-ins for the database
 * and the model.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Doc, Id } from "../convex/_generated/dataModel";
import type { ActionCtx, MutationCtx } from "../convex/_generated/server";
import type { Evaluation } from "../convex/jev";

const m = vi.hoisted(() => ({
  search: vi.fn(),
  getByCid: vi.fn(),
  bodyOf: vi.fn(),
  spendCredits: vi.fn(),
  refundCredit: vi.fn(),
  logQuestion: vi.fn(),
  readyReference: vi.fn(),
  hasAi: vi.fn(),
  evaluate: vi.fn(),
}));

vi.mock("../convex/model", async (actual) => ({
  ...(await actual<typeof import("../convex/model")>()),
  search: m.search,
  getByCid: m.getByCid,
  bodyOf: m.bodyOf,
  spendCredits: m.spendCredits,
  refundCredit: m.refundCredit,
}));
vi.mock("../convex/reference", async (actual) => ({
  ...(await actual<typeof import("../convex/reference")>()),
  logQuestion: m.logQuestion,
  readyReference: m.readyReference,
}));
vi.mock("../convex/ai", async (actual) => ({
  ...(await actual<typeof import("../convex/ai")>()),
  hasAi: m.hasAi,
}));
vi.mock("../convex/jev", async (actual) => ({
  ...(await actual<typeof import("../convex/jev")>()),
  evaluate: m.evaluate,
}));

const {
  ANSWERS,
  askQuestions,
  blocksOf,
  contentWords,
  PASSAGE_CHARS,
  passagesOf,
  prepareAsk,
  readAsk,
  REUSE_DAYS,
  reusable,
  runAsk,
  verdictOf,
} = await import("../convex/ask");
type AskConceptT = import("../convex/ask").AskConcept;

const DAY = 86_400_000;

describe("passages, cut by code", () => {
  test("a heading joins its paragraph; a long paragraph is cut at sentence ends", () => {
    const long = `${"One sentence that goes on for a while. ".repeat(30)}`;
    const blocks = blocksOf(`# Steps\n\nDo this first.\n\n${long}`, 200);
    expect(blocks[0]).toBe("# Steps\nDo this first.");
    expect(blocks.length).toBeGreaterThan(3);
    for (const b of blocks) expect(b.length).toBeLessThanOrEqual(200);
  });

  test("the blocks that share most of the question's words, in the concept's order", () => {
    const body = [
      "Stripe keys come in two kinds.",
      "Our office is in Lisbon.",
      "To rotate the secret key, create a new key and redeploy.",
      "Roll the old key after the redeploy.",
    ].join("\n\n");
    const got = passagesOf(body, "How do we rotate the Stripe secret key?", "", 2);
    expect(got).toEqual([
      "Stripe keys come in two kinds.",
      "To rotate the secret key, create a new key and redeploy.",
    ]);
  });

  test("no body: the description stands in; a passage is at most PASSAGE_CHARS", () => {
    expect(passagesOf("", "anything", "The description.")).toEqual(["The description."]);
    expect(passagesOf("x".repeat(5000), "x")[0]?.length).toBeLessThanOrEqual(PASSAGE_CHARS);
  });

  test("a question's content words, without the small ones", () => {
    expect(contentWords("How do we rotate the Stripe keys?")).toEqual(["key", "rotate", "stripe"]);
  });
});

const concept = (id: string, passages: string[]): AskConceptT => ({
  id,
  title: id.toUpperCase(),
  description: "",
  tags: [],
  passages,
  stale: false,
  verified: false,
});

const answers = (p: number[], picked?: string): Evaluation => ({
  cost: 0,
  answers: {
    ...Object.fromEntries(p.map((x, i) => [`answers${i}`, { type: "boolean", probability: x }])),
    ...(picked
      ? { passage: { type: "choice", choice: picked, probabilities: { [picked]: 0.9, none: 0.1 } } }
      : {}),
  },
});

describe("Jev's questions, and its answers read back", () => {
  const concepts = [concept("a", ["a0", "a1"]), concept("b", ["b0"])];

  test("a yes/no a concept, and one choice among every passage plus none", () => {
    const { questions, index } = askQuestions(concepts);
    expect(Object.keys(questions)).toEqual(["answers0", "answers1", "passage"]);
    const choice = questions.passage;
    expect(choice?.type === "choice" && Object.keys(choice.criteria)).toEqual([
      "p0",
      "p1",
      "p2",
      "none",
    ]);
    expect(index).toEqual([
      { c: 0, j: 0 },
      { c: 0, j: 1 },
      { c: 1, j: 0 },
    ]);
  });

  test("sure enough: the answer, its passage, and the runners-up", () => {
    const { index } = askQuestions(concepts);
    const v = verdictOf(concepts, readAsk(answers([0.92, 0.4], "p1"), 2, index));
    expect(v.answer).toMatchObject({ id: "a", passage: "a1", probability: 0.92 });
    expect(v.answer?.sure).toBe("Libro is 92% sure");
    expect(v.runners_up).toEqual([{ id: "b", title: "B", probability: 0.4 }]);
    expect(v.maybe).toEqual([]);
  });

  test("between MAYBE and ANSWERS: no answer, a maybe; under MAYBE: nothing", () => {
    const { index } = askQuestions(concepts);
    const maybe = verdictOf(concepts, readAsk(answers([0.5, 0.1]), 2, index));
    expect(maybe.answer).toBeNull();
    expect(maybe.maybe.map((x) => x.id)).toEqual(["a"]);
    const none = verdictOf(concepts, readAsk(answers([0.2, 0.1]), 2, index));
    expect(none.answer).toBeNull();
    expect(none.maybe).toEqual([]);
  });

  test("the passage choice put nothing on the winner's: its first passage", () => {
    const { index } = askQuestions(concepts);
    const v = verdictOf(concepts, readAsk(answers([0.1, 0.95], "p0"), 2, index));
    expect(v.answer).toMatchObject({ id: "b", passage: "b0" });
  });
});

describe("an earlier answer, given again", () => {
  const now = 100 * DAY;
  const asked = { _creationTime: now - DAY, libro: { cid: "a", p: 0.9 } };

  test("Libro answered it lately and its concept hasn't changed since", () => {
    expect(reusable(asked, now - 2 * DAY, now)).toBe(true);
  });
  test("not when the concept changed since, it's older than REUSE_DAYS, or Libro wasn't sure", () => {
    expect(reusable(asked, now, now)).toBe(false);
    expect(reusable({ ...asked, _creationTime: now - (REUSE_DAYS + 1) * DAY }, 0, now)).toBe(false);
    expect(reusable({ ...asked, libro: { cid: "a", p: ANSWERS - 0.01 } }, 0, now)).toBe(false);
    expect(reusable({ ...asked, libro: { p: 0.9 } }, 0, now)).toBe(false);
  });
});

// ---- the paths before and after Jev ------------------------------------------------

const WS = { _id: "ws1" as Id<"workspaces">, plan: "free" } as Doc<"workspaces">;
const hit = (id: string) => ({ id, status: "stable", title: id, snippet: "" });
const row = (cid: string, updatedAt = 1) =>
  ({
    cid,
    title: cid,
    description: "",
    tags: [],
    status: "stable",
    frontmatter: {},
    updatedAt,
  }) as unknown as Doc<"concepts">;

/** A ctx whose questions are `earlier` (newest first). */
const ctxWith = (earlier: unknown[] = []) =>
  ({
    db: {
      query: () => {
        const q = {
          withIndex: () => q,
          order: () => q,
          take: async () => earlier,
        };
        return q;
      },
    },
  }) as unknown as MutationCtx;

beforeEach(() => {
  vi.clearAllMocks();
  m.search.mockResolvedValue([hit("a"), hit("b")]);
  m.getByCid.mockImplementation(async (_c: unknown, _w: unknown, cid: string) => row(cid));
  m.bodyOf.mockResolvedValue({ body: "Rotate the key." });
  m.readyReference.mockResolvedValue(null);
  m.hasAi.mockReturnValue(true);
  m.spendCredits.mockResolvedValue({ kind: "credit", period: "2026-12", n: 1 });
});

describe("before Jev", () => {
  test("a key in the question: words only, nothing spent, nothing kept", async () => {
    const r = await prepareAsk(
      ctxWith(),
      WS,
      {},
      { question: `is ${["sk", "live", "a1B2c3D4e5F6g7H8i9J0k1L2"].join("_")} ok?` },
    );
    expect(r).toMatchObject({ done: { fallback: "words", answer: null } });
    expect(m.spendCredits).not.toHaveBeenCalled();
    expect(m.logQuestion).not.toHaveBeenCalled();
  });

  test("answered lately, unchanged: the same answer, free", async () => {
    const earlier = [
      { _creationTime: Date.now() - DAY, libro: { cid: "a", p: 0.9, passage: "P" } },
    ];
    m.getByCid.mockResolvedValue(row("a", Date.now() - 2 * DAY));
    const r = await prepareAsk(ctxWith(earlier), WS, {}, { question: "How to rotate?" });
    expect(r).toMatchObject({ done: { reused: true, answer: { id: "a", passage: "P" } } });
    expect(m.spendCredits).not.toHaveBeenCalled();
  });

  test("nothing found: a gap, free", async () => {
    m.search.mockResolvedValue([]);
    const r = await prepareAsk(ctxWith(), WS, {}, { question: "What is our node size?" });
    expect(r).toMatchObject({ done: { gap: true, answer: null } });
    expect(m.spendCredits).not.toHaveBeenCalled();
    expect(m.logQuestion).toHaveBeenCalledOnce();
  });

  test("no Libro on this server, or no credit left: the words answer", async () => {
    m.hasAi.mockReturnValue(false);
    expect(await prepareAsk(ctxWith(), WS, {}, { question: "How to rotate?" })).toMatchObject({
      done: { fallback: "libro_unavailable" },
    });
    m.hasAi.mockReturnValue(true);
    m.spendCredits.mockResolvedValue(null);
    expect(await prepareAsk(ctxWith(), WS, {}, { question: "How to rotate?" })).toMatchObject({
      done: { fallback: "no_credits" },
    });
  });

  test("otherwise one credit, from at most half the month's included credits", async () => {
    const r = await prepareAsk(ctxWith(), WS, { userId: "u" }, { question: "How to rotate?" });
    expect(m.spendCredits).toHaveBeenCalledWith(expect.anything(), WS, 1, { includedUpTo: 100 });
    expect("job" in r && r.job.candidates.map((c) => c.id)).toEqual(["a", "b"]);
    expect(m.logQuestion).not.toHaveBeenCalled();
  });
});

describe("after Jev", () => {
  const job = async () =>
    prepareAsk(ctxWith(), WS, { userId: "u" }, { question: "How to rotate?" });

  test("Jev down: the credit comes back, and the words answer", async () => {
    const runMutation = vi.fn();
    m.evaluate.mockResolvedValue(null);
    const r = await runAsk({ runMutation } as unknown as ActionCtx, await job());
    expect(r.fallback).toBe("libro_unavailable");
    expect(runMutation.mock.calls[0]?.[1]).toMatchObject({
      refund: { kind: "credit", period: "2026-12" },
    });
  });

  test("an answer goes in the ready-reference file; no answer is a gap", async () => {
    const runMutation = vi.fn();
    m.evaluate.mockResolvedValue(answers([0.2, 0.9], "p1"));
    const r = await runAsk({ runMutation } as unknown as ActionCtx, await job());
    expect(r).toMatchObject({ answer: { id: "b" }, gap: false });
    expect(runMutation.mock.calls[0]?.[1]).toMatchObject({ libro: { cid: "b", p: 0.9 } });

    m.evaluate.mockResolvedValue(answers([0.2, 0.1]));
    const none = await runAsk({ runMutation } as unknown as ActionCtx, await job());
    expect(none).toMatchObject({ answer: null, gap: true });
    expect(runMutation.mock.calls[1]?.[1].libro).toEqual({ p: 0.2 });
  });
});
