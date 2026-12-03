import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  ENTRY_MAX,
  entryHref,
  escapeOf,
  PLACEHOLDER,
  READY,
  readyOpen,
} from "../src/lib/ask-entry";

describe("the header's search: a field and Ask Libro", () => {
  test("Enter goes by the mode the person chose, never by the words", () => {
    expect(entryHref("search", "rollback")).toBe("/dashboard/search?q=rollback");
    // A question searched by word stays a word search: no credit unasked.
    expect(entryHref("search", "What needs me?")).toBe(
      `/dashboard/search?q=${encodeURIComponent("What needs me?")}`,
    );
    expect(entryHref("libro", "rollback")).toBe("/dashboard/search?q=rollback&ask=1");
    expect(entryHref("libro", "what changed?", 300)).toBe(
      `/dashboard/search?q=${encodeURIComponent("what changed?")}&ask=1&tz=300`,
    );
    expect(entryHref("search", "   ")).toBeNull();
    expect(entryHref("libro", "")).toBeNull();
    expect(entryHref("search", "x".repeat(400))).toBe(
      `/dashboard/search?q=${"x".repeat(ENTRY_MAX)}`,
    );
  });

  test("each mode says what it does while empty", () => {
    expect(PLACEHOLDER).toEqual({ search: "Search", libro: "Ask Libro about this library" });
  });

  test("the ready questions: three to ask, one to finish", () => {
    expect(READY.map((r) => r.text)).toEqual([
      "What needs me?",
      "What changed this week?",
      "Who wrote the most this month?",
      "Where is…",
    ]);
    expect(READY.filter((r) => r.fill).map((r) => r.fill)).toEqual(["Where is "]);
  });
});

describe("typing calls nothing", () => {
  test("the field and what it reads import no server call", () => {
    for (const f of ["src/lib/ask-entry.ts", "src/components/header-search.tsx"]) {
      const text = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
      expect(text, f).not.toMatch(
        /from "@\/lib\/librocat"|convex\/|fetch\(|"use server"|@\/app\/.*actions/,
      );
    }
  });
});

describe("the ready questions and Escape", () => {
  test("pressing Ask Libro shows the ready questions at once, in the empty field only", () => {
    // The press sets the mode and asks for the list in one step.
    expect(readyOpen(true, "libro", "")).toBe(true);
    // The field's own focus, reported with the mode now in force, keeps it open.
    expect(readyOpen(true, "libro", "")).toBe(true);
    // Never in Search, whatever the list asks for; never over something typed.
    expect(readyOpen(true, "search", "")).toBe(false);
    expect(readyOpen(true, "libro", "rollback")).toBe(false);
    // Pressed again (back to Search), or closed by the list itself.
    expect(readyOpen(false, "search", "")).toBe(false);
    expect(readyOpen(false, "libro", "")).toBe(false);
  });

  test("Escape clears, then goes back to Search, then leaves the field", () => {
    expect(escapeOf("libro", "where is")).toBe("clear");
    expect(escapeOf("search", "rollback")).toBe("clear");
    expect(escapeOf("libro", "")).toBe("search");
    expect(escapeOf("search", "")).toBe("leave");
  });
});
