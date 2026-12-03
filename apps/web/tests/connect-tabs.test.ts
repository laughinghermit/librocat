import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// Connect's rows of tabs each say what they choose (a tab list needs a name), and nothing else
// on Connect depends on it: the name is an attribute, not text on the page.
test("every row of tabs on Connect has a name", () => {
  const text = readFileSync(
    new URL("../src/components/connect-cards.tsx", import.meta.url),
    "utf8",
  );
  const lists = text.match(/<TabsList\b[^>]*>/g) ?? [];
  expect(lists.map((l) => /aria-label="([^"]+)"/.exec(l)?.[1])).toEqual([
    "Coding agent",
    "Coding agent",
    "Package manager",
    "Desktop agent",
    "Kind of agent",
  ]);
});
