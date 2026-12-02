/** People as rows name them (src/lib/utils.ts shortWho): an email is the part before its @. */
import { describe, expect, test } from "vitest";
import { shortWho } from "../src/lib/utils";

describe("shortWho", () => {
  test("a name stays; an email is the part before the @, capitalised", () => {
    expect(shortWho("Maya, Claude Code")).toBe("Maya, Claude Code");
    expect(shortWho("jonathan.fitzgerald-ramirez@example.com")).toBe("Jonathan.fitzgerald-ramirez");
    expect(shortWho("maya+work@acme.co.uk with Claude Code")).toBe("Maya+work with Claude Code");
  });

  test("every address in a sentence, and nothing else", () => {
    expect(shortWho("a@x.test, b@y.test with Codex")).toBe("A, B with Codex");
    expect(shortWho("Approved by priya@example.com.")).toBe("Approved by Priya.");
    expect(shortWho("Libro")).toBe("Libro");
    expect(shortWho("@mention and 3 @ 4")).toBe("@mention and 3 @ 4");
  });
});
