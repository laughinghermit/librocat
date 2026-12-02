import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { entryOrder, isQuestion, PLACES_MAX, placesFor, READY, ROOTS } from "../src/lib/ask-entry";
import type { TreeChildren, TreeNode } from "../src/lib/explorer";

const folder = (value: string): TreeNode => ({
  value,
  href: `/dashboard/folders/${value.split("/").slice(1).join("/")}`,
  name: value.split("/").at(-1) ?? value,
  label: value,
  kind: "folder",
});
const file = (id: string, name: string): TreeNode => ({
  value: `concept:${id}`,
  href: `/dashboard/concepts/${id}`,
  name,
  label: name,
  kind: "file",
});
const known: Record<string, TreeChildren> = {
  concepts: { nodes: [folder("concepts/deploys"), folder("concepts/api"), file("a", "deploys")] },
  "concepts/deploys": { nodes: [folder("concepts/deploys/runbooks")] },
  needs: { nodes: [folder("needs/approve")] },
};

describe("which of the two Enter runs", () => {
  test("a question mark, or a question's first word, is a question", () => {
    for (const q of [
      "rollback?",
      "What needs me",
      "where is the rollback runbook",
      "who wrote this",
      "Which shelf",
      "how do we deploy",
      "why SQS",
      "when do we freeze",
      "is staging shared",
      "are deploys frozen",
      "do we deploy on Fridays",
      "does the API version",
      "can a reader add",
      "should I rebase",
      "what's waiting",
      "  Where is…",
    ]) {
      expect(isQuestion(q), q).toBe(true);
    }
  });

  test("words to look for are not", () => {
    for (const q of [
      "rollback",
      "deploy freeze",
      "isolation levels",
      "area codes",
      "",
      "  ",
      "whatever works",
      "dose",
    ]) {
      expect(isQuestion(q), q).toBe(false);
    }
  });

  test("a question asks first, anything else searches first", () => {
    expect(entryOrder("where is the runbook")).toEqual(["ask", "search"]);
    expect(entryOrder("runbook")).toEqual(["search", "ask"]);
  });
});

describe("what the empty dialog offers", () => {
  test("four ready questions, the last only starting a sentence", () => {
    expect(READY.map((r) => r.text)).toEqual([
      "What needs me?",
      "What changed this week?",
      "Who wrote the most this month?",
      "Where is…",
    ]);
    expect(READY.filter((r) => r.fill).map((r) => r.fill)).toEqual(["Where is "]);
  });

  test("the roots and Settings, with nothing typed", () => {
    expect(placesFor("", known)).toBe(ROOTS);
    expect(ROOTS.map((r) => r.name)).toEqual([
      "Needs you",
      "Concepts",
      "Files",
      "History",
      "Settings",
    ]);
  });
});

describe("places whose names match, from the tree at hand", () => {
  test("folders only, each once, with where they are", () => {
    expect(placesFor("deploy", known)).toEqual([
      {
        key: "concepts/deploys",
        name: "deploys",
        within: "Concepts",
        href: "/dashboard/folders/deploys",
      },
    ]);
    expect(placesFor("run", known)[0]).toMatchObject({
      name: "runbooks",
      within: "Concepts / deploys",
    });
  });

  test("roots come first, and a name that starts with the text before one that holds it", () => {
    const more: Record<string, TreeChildren> = {
      concepts: { nodes: [folder("concepts/old-files"), folder("concepts/files-in")] },
    };
    expect(placesFor("files", more).map((p) => p.name)).toEqual(["Files", "files-in", "old-files"]);
  });

  test("never more than a few", () => {
    const many: Record<string, TreeChildren> = {
      concepts: { nodes: Array.from({ length: 30 }, (_, i) => folder(`concepts/team-${i}`)) },
    };
    expect(placesFor("team", many)).toHaveLength(PLACES_MAX);
  });
});

describe("typing calls nothing", () => {
  test("the dialog and what it reads import no server call", () => {
    for (const f of ["src/lib/ask-entry.ts", "src/components/header-search.tsx"]) {
      const text = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
      expect(text, f).not.toMatch(
        /from "@\/lib\/librocat"|convex\/|fetch\(|"use server"|@\/app\/.*actions/,
      );
    }
  });
});
