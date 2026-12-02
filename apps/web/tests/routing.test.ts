/**
 * Who works each item on Libro's shelf (convex/routing.ts), what the person
 * is asked to do, an agent's claim, and the grouped data the dashboard reads
 * (dashboard.ts shelfNeeds); the see-also and shelving proposals Libro files
 * (libro.ts), and the group approval "Libro is sure" uses (checkGroup).
 */

import { bfsGraph } from "@librocat/core/format";
import { describe, expect, test } from "vitest";
import { shelfNeeds } from "../convex/dashboard";
import type { Evaluation } from "../convex/jev";
import {
  alreadyTied,
  checkGroup,
  coverageQuestions,
  coveredOf,
  RELATED,
  relatedPicks,
  relatedQuestions,
  SHELVE,
  SURE_HEAVY_MAX,
  shelvedId,
  shelvePicks,
  shelveQuestions,
} from "../convex/libro";
import { facetsOf, relatedOf } from "../convex/model";
import { doneBy, groupOf, isNewKind, routeOf, TAKE_MS, takenByOther } from "../convex/routing";

describe("routing", () => {
  test("an agent first: a concept to verify, and Libro's pair it isn't sure of", () => {
    expect(routeOf({ kind: "stale", by: "libro" })).toBe("agent");
    expect(routeOf({ kind: "supersede", by: "libro" })).toBe("agent");
  });

  test("the person: ready to decide, Libro sure or an agent's own", () => {
    expect(routeOf({ kind: "supersede", by: "libro", sure: true })).toBe("person");
    expect(routeOf({ kind: "supersede", by: "agent" })).toBe("person");
    for (const kind of ["merge", "deprecate", "synonym", "date", "related", "shelve", "add"]) {
      expect(routeOf({ kind, by: "libro" })).toBe("person");
    }
  });

  test("what the person is asked to do", () => {
    expect(groupOf({ kind: "edit" })).toBe("approve_change");
    expect(groupOf({ kind: "merge" })).toBe("check_merge");
    expect(groupOf({ kind: "deprecate" })).toBe("retire");
    expect(groupOf({ kind: "supersede" })).toBe("retire");
    expect(groupOf({ kind: "related" })).toBe("confirm");
    expect(groupOf({ kind: "date" })).toBe("confirm");
  });

  test("the kinds an older tab doesn't know", () => {
    expect(isNewKind("related")).toBe(true);
    expect(isNewKind("shelve")).toBe(true);
    expect(isNewKind("merge")).toBe(false);
  });

  test("a claim holds an hour, against other agents only", () => {
    const now = 10 * TAKE_MS;
    const item = { takenClient: "Claude Code", takenBy: "u1", takenAt: now - 1000 };
    expect(takenByOther(item, { userId: "u1", client: "Claude Code" }, now)).toBe(false);
    expect(takenByOther(item, { userId: "u2", client: "Codex" }, now)).toBe(true);
    expect(takenByOther({ ...item, takenAt: now - TAKE_MS }, { client: "Codex" }, now)).toBe(false);
  });

  test("who did an item's agent part", () => {
    expect(doneBy({})).toBeNull();
    expect(doneBy({ doneClient: "Claude Code", doneAt: 5 })).toEqual({
      client: "Claude Code",
      at: 5,
    });
  });

  test("each shelf's items for the person", () => {
    expect(
      shelfNeeds([
        { shelf: "acme", route: "person" },
        { shelf: "acme", route: "person" },
        { shelf: "acme", route: "agent" },
        { shelf: "", route: "person" },
        { shelf: null, route: "person" },
      ]),
    ).toEqual({ acme: 2, "": 1 });
  });
});

const boolean = (entries: Record<string, number>): Evaluation => ({
  cost: 0,
  answers: Object.fromEntries(
    Object.entries(entries).map(([k, p]) => [k, { type: "boolean", probability: p }]),
  ),
});

describe("see also", () => {
  const rec = (id: string) => ({ id, title: id, description: "", tags: [] });

  test("one yes/no a pair; filed at RELATED", () => {
    expect(Object.keys(relatedQuestions(2))).toEqual(["related0", "related1"]);
    const picks = relatedPicks(boolean({ related0: RELATED, related1: RELATED - 0.01 }), [
      { a: rec("a"), b: rec("b") },
      { a: rec("c"), b: rec("d") },
    ]);
    expect(picks).toEqual([{ subject: "a", target: "b", p: RELATED }]);
  });

  test("a pair already linked or related either way is left out", () => {
    const d = (cid: string, links: string[] = [], related?: string[]) => ({
      cid,
      links,
      frontmatter: related ? { related } : {},
    });
    expect(alreadyTied(d("a", ["b"]), d("b"))).toBe(true);
    expect(alreadyTied(d("a"), d("b", [], ["a"]))).toBe(true);
    expect(alreadyTied(d("a"), d("b"))).toBe(false);
  });

  test("`related` is read as ids, and filed in the catalog index", () => {
    expect(relatedOf({ related: ["a", 3, "", "b"] })).toEqual(["a", "b"]);
    expect(relatedOf({})).toEqual([]);
    const f = facetsOf({
      type: "Note",
      status: "stable",
      tags: [],
      frontmatter: { related: ["x"] },
    });
    expect(f).toContainEqual({ kind: "related", value: "x" });
  });

  test("the graph draws a see-also once, undirected", async () => {
    const g = await bfsGraph(
      "a",
      { depth: 1 },
      async (id) => ({
        outbound: [],
        inbound: [],
        related: id === "a" ? [{ id: "b" }] : [{ id: "a" }],
      }),
      async (id) => ({ id, title: id, exists: true }),
    );
    expect(g.edges).toEqual([{ src: "a", dst: "b", kind: "related" }]);
  });
});

describe("shelving", () => {
  const shelves = [
    { shelf: "billing", titles: ["Stripe webhooks"] },
    { shelf: "platform", titles: [] },
  ];

  test("a choice among the shelves, and none", () => {
    const q = shelveQuestions(1, shelves).shelf0;
    expect(q?.type === "choice" && Object.keys(q.criteria)).toEqual(["s0", "s1", "none"]);
  });

  test("a pick at SHELVE or more; none, or less sure, is no pick", () => {
    const e: Evaluation = {
      cost: 0,
      answers: {
        shelf0: { type: "choice", choice: "s0", probabilities: { s0: SHELVE, s1: 0.1, none: 0.1 } },
        shelf1: { type: "choice", choice: "none", probabilities: { s0: 0.1, none: 0.9 } },
        shelf2: { type: "choice", choice: "s1", probabilities: { s1: 0.6, none: 0.4 } },
      },
    };
    expect(shelvePicks(e, ["x", "y", "z"], shelves)).toEqual([
      { id: "x", shelf: "billing", p: SHELVE },
    ]);
  });

  test("approving moves the concept onto the shelf, its id after it", () => {
    expect(shelvedId("stripe-portal", "billing")).toBe("billing/stripe-portal");
  });
});

describe("coverage: the newer says all the older does", () => {
  test("one question a part; a pair is as covered as its least covered part", () => {
    expect(Object.keys(coverageQuestions([2, 1]))).toEqual(["cov0_0", "cov0_1", "cov1_0"]);
    const least = coveredOf(boolean({ cov0_0: 0.99, cov0_1: 0.5, cov1_0: 0.95 }), [2, 1]);
    expect(least).toEqual([0.5, 0.95]);
    expect(coveredOf(boolean({}), [1])).toEqual([0]);
  });
});

describe("approving a group", () => {
  test("the old groups still go together", () => {
    expect(() =>
      checkGroup([{ kind: "synonym" }, { kind: "date" }, { kind: "add" }], false),
    ).not.toThrow();
    expect(() => checkGroup([{ kind: "merge" }], false)).toThrow(/approved together/);
  });

  test("with `sure`: what Libro is sure of, one kind at a time", () => {
    expect(() => checkGroup([{ kind: "related", sure: true }], true)).not.toThrow();
    expect(() =>
      checkGroup(
        [
          { kind: "related", sure: true },
          { kind: "date", sure: true },
        ],
        true,
      ),
    ).toThrow(/one kind/);
    expect(() => checkGroup([{ kind: "related" }], true)).toThrow(/sure of/);
    expect(() => checkGroup([{ kind: "deprecate", sure: true }], true)).toThrow(/one at a time/);
  });

  test("moves and rewrites go in smaller groups", () => {
    const many = Array.from({ length: SURE_HEAVY_MAX + 1 }, () => ({ kind: "shelve", sure: true }));
    expect(() => checkGroup(many, true)).toThrow(/at most/);
    expect(() => checkGroup(many.slice(1), true)).not.toThrow();
  });
});
