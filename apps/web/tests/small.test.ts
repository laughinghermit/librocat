import { CONCEPT_SOFT_LIMIT, longConceptNote } from "@librocat/core/library";
import { describe, expect, test } from "vitest";
import { openHref, readOrder } from "../src/lib/explorer";
import { excerptOf, PREVIEW_CHARS } from "../src/lib/small";

describe("the beginning of a longer one", () => {
  const para = (n: number, word: string) => `${Array.from({ length: n }, () => word).join(" ")}.`;

  test("a small body is its own excerpt", () => {
    expect(excerptOf("  Short.  ")).toBe("Short.");
  });

  test("whole paragraphs while they fit", () => {
    const body = [para(40, "alpha"), para(40, "beta"), para(60, "gamma")].join("\n\n");
    const cut = excerptOf(body);
    expect(cut).toBe([para(40, "alpha"), para(40, "beta")].join("\n\n"));
    expect(cut.length).toBeLessThanOrEqual(PREVIEW_CHARS);
  });

  test("one long paragraph ends at a sentence", () => {
    const body = `${"One sentence here. ".repeat(60)}`.trim();
    const cut = excerptOf(body);
    expect(cut.length).toBeLessThanOrEqual(PREVIEW_CHARS);
    expect(cut.endsWith(".")).toBe(true);
  });

  test("it stops before what a row doesn't hold", () => {
    const body = `Intro line.\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n${para(200, "tail")}`;
    expect(excerptOf(body)).toBe("Intro line.");
  });
});

describe("a list's address with a row open", () => {
  test("sets, replaces and clears `open`, keeping the rest", () => {
    expect(openHref("/dashboard/folders/deploys?sort=name", "deploys/freeze")).toBe(
      "/dashboard/folders/deploys?sort=name&open=deploys%2Ffreeze",
    );
    expect(openHref("/dashboard/folders/deploys?open=a&sort=name", "b")).toBe(
      "/dashboard/folders/deploys?open=b&sort=name",
    );
    expect(openHref("http://localhost:3001/dashboard/search?q=x&open=a", null)).toBe(
      "/dashboard/search?q=x",
    );
  });
});

describe("a concept's soft length limit", () => {
  test("nothing is said at or under it", () => {
    expect(longConceptNote("a".repeat(CONCEPT_SOFT_LIMIT))).toBeNull();
    expect(longConceptNote(undefined)).toBeNull();
  });

  test("over it, the write is told how long and what to do", () => {
    const note = longConceptNote("a".repeat(CONCEPT_SOFT_LIMIT + 345));
    expect(note).toContain("2,345 characters");
    expect(note).toContain("under 2,000");
    expect(note).toContain("Split it");
  });
});

describe("a folder read as one page", () => {
  test("keeps the order it came in, an introduction first", () => {
    const files = [
      { id: "deploys/a", title: "Alpha" },
      { id: "deploys/b", title: "Beta" },
      { id: "deploys/start", title: "Start here: how deploys work" },
    ];
    expect(readOrder(files).map((f) => f.id)).toEqual(["deploys/start", "deploys/a", "deploys/b"]);
    expect(
      readOrder([
        { id: "x/z", title: "Z" },
        { id: "x/index", title: "About x" },
      ])[0]?.id,
    ).toBe("x/index");
  });
});
