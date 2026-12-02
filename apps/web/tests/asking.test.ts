/**
 * What the Library's search sends to Libro (src/lib/asking.ts): a question
 * costs a credit, so the one rule that tells a question from keywords,
 * and the rows its one call brings.
 */

import { describe, expect, test } from "vitest";
import { askedRows, isQuestion } from "../src/lib/asking";

describe("whether the search reads as a question", () => {
  test("it ends with a question mark", () => {
    expect(isQuestion("rollback?")).toBe(true);
    expect(isQuestion("  deploy steps ? ")).toBe(true);
  });
  test("it starts with a question word and goes on", () => {
    expect(isQuestion("how deploy")).toBe(true);
    expect(isQuestion("Who approves releases")).toBe(true);
    expect(isQuestion("can agents delete")).toBe(true);
    // A lone question word is a word to search by.
    expect(isQuestion("how")).toBe(false);
    expect(isQuestion("who")).toBe(false);
  });
  test("four words or more are a sentence", () => {
    expect(isQuestion("rotate the stripe keys")).toBe(true);
    expect(isQuestion("rotate stripe keys")).toBe(false);
  });
  test("keywords, an id, or nothing are a word search", () => {
    expect(isQuestion("deploy")).toBe(false);
    expect(isQuestion("ops/deploy rollback")).toBe(false);
    expect(isQuestion("howto deploy")).toBe(false);
    expect(isQuestion("")).toBe(false);
    expect(isQuestion("   ")).toBe(false);
  });
});

describe("the rows under Libro's answer", () => {
  const hit = (id: string, more: object = {}) => ({
    id,
    title: id,
    description: "About it.",
    type: "Note",
    status: "active",
    cites: 0,
    ...more,
  });

  test("the word matches, in order, without the concept that answers", () => {
    const rows = askedRows(
      [hit("ops/rollback"), hit("ops/deploy"), hit("ops/flags")],
      "ops/rollback",
    );
    expect(rows.map((r) => r.id)).toEqual(["ops/deploy", "ops/flags"]);
  });

  test("no answer: every match is a row", () => {
    expect(askedRows([hit("a"), hit("b")])).toHaveLength(2);
  });

  test("a row shows where the words matched, else its description, and its id for no title", () => {
    const [found, plain] = askedRows([
      hit("a", { snippet: "the release rolls back" }),
      hit("b", { title: null }),
    ]);
    expect(found).toMatchObject({ description: "the release rolls back", snippet: true });
    expect(plain).toMatchObject({ title: "b", description: "About it.", snippet: false });
  });
});
