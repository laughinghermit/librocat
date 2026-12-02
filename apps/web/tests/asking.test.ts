/**
 * What the Library's search sends to Libro (src/lib/asking.ts): a question
 * costs a credit, so the one rule that tells a question from keywords.
 */

import { describe, expect, test } from "vitest";
import { isQuestion } from "../src/lib/asking";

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
