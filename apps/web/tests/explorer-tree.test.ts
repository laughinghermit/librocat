/**
 * The explorer's tree, its one URL builder, Ask's address, an agent's
 * "show" picked up, and Connect's choices: the pure parts.
 */
import { describe, expect, test } from "vitest";
import { aboutFrom } from "../convex/folders";
import {
  askHref,
  conceptCrumbs,
  conceptLabel,
  fileHref,
  folderHref,
  historyHref,
  hrefOf,
  needsHref,
  needsMark,
  placeOf,
  searchHref,
  TREE_FILES,
  UNFILED,
  UNFILED_HREF,
  wayTo,
} from "../src/lib/explorer";
import { locationHref } from "../src/lib/location-url";
import { itemHref, waitsWord } from "../src/lib/need-words";
import { mayAsk, SHOWN_APART, shownKey, shownWords } from "../src/lib/shown";
import { codingAgents, connectChoices } from "../src/lib/site";
import { fileKids, folderKids, historyKids, kindNodes, needKids } from "../src/lib/tree-nodes";

describe("one URL builder", () => {
  test("the explorer's hrefOf is location-url's locationHref", () => {
    expect(hrefOf).toBe(locationHref);
  });

  test("every named helper builds what the one function builds", () => {
    expect(folderHref("api/auth")).toBe(locationHref({ root: "concepts", folder: "api/auth" }));
    expect(folderHref("")).toBe(locationHref({ root: "concepts" }));
    expect(needsHref("merges", "p 1")).toBe(
      locationHref({ root: "needs", group: "merges", item: "p 1" }),
    );
    expect(fileHref("s1", "pdf")).toBe(locationHref({ root: "files", kind: "pdf", file: "s1" }));
    expect(historyHref("2026-12-01", 300)).toBe(
      locationHref({ root: "history", day: "2026-12-01", tz: 300 }),
    );
    expect(searchHref("roll back", true)).toBe(
      locationHref({ root: "search", q: "roll back", ask: true }),
    );
  });

  test("every address a location builds is a place in the tree", () => {
    expect(placeOf(hrefOf({ root: "concepts", file: "api/auth/keys" }))).toEqual({
      root: "concepts",
      value: "concept:api/auth/keys",
      parent: "concepts/api/auth",
    });
    // Needs you is one list and History one timeline: a kind or a day is still that root.
    expect(hrefOf({ root: "needs", group: "approve" })).toBe("/dashboard/needs?kind=approve");
    expect(placeOf("/dashboard/needs")?.value).toBe("needs");
    expect(hrefOf({ root: "history", day: "2026-12-01" })).toBe(
      "/dashboard/history?day=2026-12-01",
    );
    expect(placeOf("/dashboard/history")?.value).toBe("history");
  });
});

describe("Ask Libro's address", () => {
  test("the asker's clock goes with the question", () => {
    expect(askHref("what changed today", 300)).toBe(
      "/dashboard/search?q=what%20changed%20today&ask=1&tz=300",
    );
    expect(askHref("x")).toBe("/dashboard/search?q=x&ask=1");
  });
});

describe("the tree's folders and files", () => {
  const folder = { path: "api/auth", name: "auth", count: 2, total: 5, needs: 1 };

  test("a Concepts folder lists its folders, then its files, each with its label", () => {
    const kids = folderKids(
      "api",
      [folder],
      [{ id: "api/limits", title: "API keys get 100 requests a minute", needs: true }],
      1,
    );
    expect(Object.keys(kids)).toEqual(["concepts/api"]);
    const [dir, file] = kids["concepts/api"]?.nodes ?? [];
    expect(dir).toMatchObject({
      value: "concepts/api/auth",
      kind: "folder",
      branch: true,
      href: "/dashboard/folders/api/auth",
      label: "auth, folder, 5 concepts",
    });
    expect(file).toMatchObject({
      value: "concept:api/limits",
      kind: "file",
      href: "/dashboard/concepts/api/limits",
      label: conceptLabel("API keys get 100 requests a minute"),
      needs: 1,
    });
    expect(kids["concepts/api"]?.more).toBeUndefined();
  });

  test("past TREE_FILES files a folder offers the rest in its pane", () => {
    const files = Array.from({ length: TREE_FILES + 5 }, (_, i) => ({
      id: `api/c${i}`,
      title: `c${i}`,
      needs: false,
    }));
    const kids = folderKids("api", [], files, 40)["concepts/api"];
    expect(kids?.nodes).toHaveLength(TREE_FILES);
    expect(kids?.more).toEqual({ href: "/dashboard/folders/api", total: 40 });
    // The root's own: Concepts'.
    expect(Object.keys(folderKids("", [folder], [], 0))).toEqual(["concepts"]);
  });

  test("Concepts' top level is folders only: the concepts in no folder are under Unfiled, last", () => {
    const loose = [
      { id: "welcome", title: "Welcome", needs: false },
      { id: "faq", title: "FAQ", needs: true },
    ];
    const kids = folderKids(
      "",
      [folder, { ...folder, path: "unfiled", name: "unfiled" }],
      loose,
      2,
    );
    expect(Object.keys(kids)).toEqual(["concepts", UNFILED]);
    // A real folder named "unfiled" keeps its own value and address: the two never merge.
    expect(kids.concepts?.nodes.map((n) => [n.value, n.href])).toEqual([
      ["concepts/api/auth", "/dashboard/folders/api/auth"],
      ["concepts/unfiled", "/dashboard/folders/unfiled"],
      [UNFILED, UNFILED_HREF],
    ]);
    expect(kids.concepts?.nodes.at(-1)).toMatchObject({
      name: "Unfiled",
      kind: "folder",
      branch: true,
      label: "Unfiled, folder, 2 concepts",
    });
    expect(kids[UNFILED]?.nodes.map((n) => n.value)).toEqual(["concept:welcome", "concept:faq"]);
    // None in no folder: no Unfiled.
    expect(Object.keys(folderKids("", [folder], [], 0))).toEqual(["concepts"]);
    expect(folderKids("", [folder], [], 0).concepts?.nodes).toHaveLength(1);
  });

  test("a direct link to a concept in no folder reveals it under Unfiled", () => {
    expect(placeOf("/dashboard/concepts/welcome")).toEqual({
      root: "concepts",
      value: "concept:welcome",
      parent: UNFILED,
    });
    expect(wayTo(UNFILED)).toEqual(["concepts", UNFILED]);
    expect(placeOf("/dashboard/concepts/api/limits")?.parent).toBe("concepts/api");
    expect(placeOf("/dashboard/folders/unfiled")?.value).toBe("concepts/unfiled");
    expect(conceptCrumbs("welcome", "Welcome")).toEqual([
      { label: "Concepts", href: "/dashboard/concepts" },
      { label: "Unfiled", href: UNFILED_HREF },
      { label: "Welcome" },
    ]);
    expect(conceptCrumbs("api/auth/keys", "Keys").map((c) => c.label)).toEqual([
      "Concepts",
      "api",
      "auth",
      "Keys",
    ]);
  });

  test("Needs you is one flat list: each item a file, a request by its request, what waits for an agent last", () => {
    const item = (over: Record<string, unknown>) =>
      ({
        id: "p1",
        kind: "date",
        subject: "billing/trial",
        target: null,
        route: "person",
        group: "confirm",
        ...over,
      }) as never;
    const data = {
      items: [
        item({}),
        item({ id: "p2", kind: "edit", group: "approve_change", request: "r9", title: "Fix it" }),
        item({ id: "p3", kind: "gap", route: "agent" }),
      ],
      titles: { "billing/trial": "Trials last 14 days" },
      groups: [
        { group: "approve_change", label: "Approve changes", count: 1 },
        { group: "confirm", label: "Confirm", count: 1 },
      ],
      waiting_for_agent: {
        count: 2,
        questions: [{ key: "k1", text: "how do refunds work", count: 2, at: 1 }],
        files: [],
        returned: 0,
      },
    } as never;
    const kids = needKids(data);
    // No folders of kinds: change requests first, then what to confirm, then the agent's.
    expect(Object.keys(kids)).toEqual(["needs"]);
    expect(kids.needs?.nodes.map((n) => n.value)).toEqual([
      "need:r9",
      "need:p1",
      "question:k1",
      "need:p3",
    ]);
    expect(kids.needs?.nodes[1]).toEqual({
      value: "need:p1",
      href: "/dashboard/needs?item=p1",
      name: "Needs a review date: Trials last 14 days",
      label: "Needs a review date: Trials last 14 days, item",
      kind: "file",
      icon: "concept",
    });
    expect(kids.needs?.nodes[0]).toMatchObject({
      value: "need:r9",
      href: "/dashboard/needs/approve/r9",
      icon: "change",
    });
  });

  test("History opens one level: its days, each a leaf with its date, then Older", () => {
    const days = Array.from({ length: 16 }, (_, i) => ({
      day: `2026-11-${String(30 - i).padStart(2, "0")}`,
      count: i + 1,
    }));
    const kids = historyKids(
      { days: [{ day: "2026-12-02", count: 3 }, ...days], rows: [], cursor: "c1" } as never,
      0,
    );
    expect(Object.keys(kids)).toEqual(["history"]);
    expect(kids.history?.nodes).toHaveLength(14);
    expect(kids.history?.nodes[0]).toMatchObject({
      value: "day:2026-12-02",
      href: "/dashboard/history?day=2026-12-02",
      kind: "file",
      icon: "day",
      label: "Dec 2, 2026, 3 changes",
    });
    expect(kids.history?.nodes[0]?.name).toMatch(/^Dec 2/);
    expect(kids.history?.nodes[0]?.name).not.toMatch(/Today|Yesterday/);
    expect(kids.history?.nodes[0]?.label).toMatch(/, 3 changes$/);
    expect(kids.history?.more).toEqual({
      href: "/dashboard/history?after=c1",
      total: 17,
      label: "Older",
    });
    // A short history has no more to go to.
    expect(
      historyKids({ days: [{ day: "2026-12-02", count: 1 }], rows: [], cursor: null } as never, 0)
        .history?.more,
    ).toBeUndefined();
  });

  test("Files' folders are its kinds; a kind lists its files", () => {
    const kinds = [{ kind: "pdf", label: "PDFs", count: 30 }];
    expect(kindNodes(kinds)[0]).toMatchObject({
      value: "files/pdf",
      kind: "folder",
      branch: true,
      label: "PDFs, folder, 30 files",
    });
    const kids = fileKids("pdf", {
      kinds,
      files: [{ id: "s1", title: "Pricing deck", kind: "pdf" }],
      cursor: null,
    } as never);
    expect(kids["files/pdf"]?.nodes[0]).toMatchObject({
      value: "file:s1",
      href: "/dashboard/files/pdf/s1",
      label: "Pricing deck, file",
    });
    expect(kids["files/pdf"]?.more).toEqual({ href: "/dashboard/files/pdf", total: 30 });
  });
});

describe("the green dot, the tree's alone", () => {
  test("a file needs you; a folder says how many wait inside; nothing waiting, no dot", () => {
    expect(needsMark(1, false)).toBe("Needs you");
    expect(needsMark(3, true)).toBe("Needs you: 3 waiting inside");
    expect(needsMark(0, true)).toBeUndefined();
    expect(needsMark(undefined, false)).toBeUndefined();
  });

  test("a list says what waits in words: the concept page's own, to the item in Needs you", () => {
    expect(waitsWord("shelve")).toBe("A move");
    expect(waitsWord("merge")).toBe("A possible duplicate");
    expect(waitsWord("date")).toBe("A review date");
    expect(waitsWord("something-new")).toBe("A decision");
    expect(itemHref({ id: "p1", kind: "shelve", group: "confirm" })).toContain("/dashboard/needs");
  });
});

describe("an agent's show, picked up", () => {
  test("the toast names the agent, or says yours", () => {
    expect(shownWords("Claude Code")).toBe("Claude Code showed you this");
    expect(shownWords(null)).toBe("Your agent showed you this");
    expect(shownWords("  ")).toBe("Your agent showed you this");
  });

  test("the tab asks at most once every ten seconds", () => {
    expect(SHOWN_APART).toBe(10_000);
    expect(mayAsk(0, 5_000_000)).toBe(true);
    expect(mayAsk(1_000, 10_999)).toBe(false);
    expect(mayAsk(1_000, 11_000)).toBe(true);
  });

  test("one pointer is one key: followed once", () => {
    const a = { location: { root: "concepts" as const }, by: null, at: 5 };
    expect(shownKey(a)).toBe(shownKey({ ...a, by: "Codex" }));
    expect(shownKey(a)).not.toBe(shownKey({ ...a, at: 6 }));
  });
});

describe("Connect's choices", () => {
  const url = "https://librocat.com/mcp";
  const choices = connectChoices(url);

  test("the four coding agents, then any other agent, one thing to copy each", () => {
    expect(choices.map((c) => c.agent)).toEqual([
      "Claude Code",
      "Codex",
      "Grok Build",
      "GitHub Copilot",
      "Any other agent",
    ]);
    for (const c of choices) expect(c.copy).toContain(url);
  });

  test("the same commands the Connect page lists", () => {
    for (const a of codingAgents(url)) {
      const c = choices.find((x) => x.agent === a.agent);
      expect(c?.copy).toBe(a.command ?? a.config?.json);
      expect(c?.command).toBe(a.command !== undefined);
    }
  });

  test("any other agent gets the address and a generic MCP entry", () => {
    const other = choices.at(-1);
    expect(other?.method).toBe("mcp");
    expect(other?.where).toContain(url);
    expect(JSON.parse(other?.copy ?? "{}")).toEqual({
      mcpServers: { librocat: { type: "http", url } },
    });
  });
});

describe("a folder's derived line", () => {
  test("says each name once", () => {
    expect(aboutFrom(["runbooks", "runbooks"], ["API rate limits", "API rate limits "])).toBe(
      "runbooks · API rate limits",
    );
    expect(aboutFrom([], ["Release process", "Feature flags"])).toBe(
      "Release process, Feature flags",
    );
  });
});

describe("which Needs you items open on a page of their own", () => {
  test("a change, a merge, a replacement have something to read; the rest are their row", async () => {
    const { needHasPage, locationHref } = await import("../src/lib/location-url");
    for (const kind of ["add", "edit", "delete", "merge", "supersede"]) {
      expect(needHasPage(kind)).toBe(true);
    }
    for (const kind of ["synonym", "related", "date", "shelve", "deprecate", "stale", "gap"]) {
      expect(needHasPage(kind)).toBe(false);
    }
    expect(locationHref({ root: "needs", group: "merges", item: "p1" })).toBe(
      "/dashboard/needs/merges/p1",
    );
    // A row-only item's address is the list's, with the row named.
    expect(locationHref({ root: "needs", group: "confirm", item: "p 1", row: true })).toBe(
      "/dashboard/needs?item=p%201",
    );
    // One kind alone.
    expect(locationHref({ root: "needs", group: "retire" })).toBe("/dashboard/needs?kind=retire");
    expect(locationHref({ root: "needs", item: "p1", row: true })).toBe("/dashboard/needs");
  });

  test("an item's link follows it", async () => {
    const { itemHref } = await import("../src/lib/need-words");
    expect(itemHref({ kind: "synonym", group: "confirm", id: "p1" })).toBe(
      "/dashboard/needs?item=p1",
    );
    expect(itemHref({ kind: "deprecate", group: "retire", id: "p2" })).toBe(
      "/dashboard/needs?item=p2",
    );
    expect(itemHref({ kind: "edit", group: "approve_change", id: "p3", request: "r9" })).toBe(
      "/dashboard/needs/approve/r9",
    );
    expect(itemHref({ kind: "merge", group: "check_merge", id: "p4" })).toBe(
      "/dashboard/needs/merges/p4",
    );
  });
});

describe("change requests in the tree, as an editor's source control", () => {
  test("a change's letter: M edited, A new, D retired", async () => {
    const { changeMark, MARK_WORD } = await import("../src/lib/explorer");
    expect(["edit", "add", "delete", "merge"].map(changeMark)).toEqual(["M", "A", "D", undefined]);
    expect(MARK_WORD).toEqual({ M: "edited", A: "new", D: "retired" });
  });

  test("a request of several is a folder of its changed files; of one, a file", async () => {
    const { needKids } = await import("../src/lib/tree-nodes");
    const base = { route: "person", group: "approve_change", sure: false, target: null };
    const data = {
      groups: [],
      items: [
        {
          ...base,
          id: "p1",
          kind: "edit",
          subject: "api/keys",
          request: "b1",
          title: "Move retries",
          changes: 2,
          parts: [
            { id: "p1", kind: "edit", subject: "api/keys", title: null },
            { id: "p2", kind: "add", subject: "api/queue", title: "The job queue" },
          ],
        },
        {
          ...base,
          id: "p3",
          kind: "delete",
          subject: "api/old",
          request: "p3",
          title: "Retire it",
          changes: 1,
          parts: [{ id: "p3", kind: "delete", subject: "api/old", title: null }],
        },
      ],
      titles: { "api/keys": "API keys", "api/old": "Old keys" },
      waiting_for_agent: {
        count: 1,
        questions: [],
        files: [],
        returned: 0,
        asks: [
          {
            id: "n1",
            text: "Add a runbook",
            by: "Maya",
            at: 1,
            target: { dir: "deploys", title: "deploys" },
          },
        ],
      },
    } as never;
    const kids = needKids(data);
    const [several, one] = kids.needs?.nodes ?? [];
    expect(several).toMatchObject({
      value: "needs/b1",
      kind: "folder",
      branch: true,
      href: "/dashboard/needs/approve/b1",
      label: "Move retries, folder, 2 changes",
    });
    expect(one).toMatchObject({
      value: "need:p3",
      kind: "file",
      mark: "D",
      href: "/dashboard/needs/approve/p3",
    });
    expect(one?.label).toMatch(/, retired$/);
    expect(kids["needs/b1"]?.nodes).toMatchObject([
      { value: "part:p1", name: "API keys", mark: "M", href: "/dashboard/needs/approve/b1#p1" },
      { value: "part:p2", name: "The job queue", mark: "A", label: "The job queue, new" },
    ]);
    // A person's note for agents is a file after the person's items, leading to what it's on.
    expect(kids.needs?.nodes[2]).toMatchObject({
      value: "note:n1",
      href: "/dashboard/folders/deploys",
      label: "Add a runbook, note for agents",
    });
  });

  test("one change of a request, and one change of a day, each have an address the tree finds", async () => {
    const { placeOf, partHref, changeHref } = await import("../src/lib/explorer");
    expect(partHref("b1", "p2")).toBe("/dashboard/needs/approve/b1#p2");
    expect(partHref("p3", "p3")).toBe("/dashboard/needs/approve/p3");
    expect(placeOf("/dashboard/needs/approve/b1/p2")).toEqual({
      root: "needs",
      value: "part:p2",
      parent: "needs/b1",
    });
    expect(changeHref("2026-12-02", 3, "api/keys")).toBe(
      "/dashboard/history/2026-12-02/3/api/keys",
    );
    // A version's address names its day: that day is marked, under History.
    expect(placeOf("/dashboard/history/2026-12-02/3/api/keys")).toEqual({
      root: "history",
      value: "day:2026-12-02",
      parent: "history",
    });
  });

  test("a folder isn't connected to the folders above it", async () => {
    const { connectedOf } = await import("../convex/folders");
    const rows = [
      { from: "deploys/runbooks", to: "deploys", count: 4 },
      { from: "deploys/runbooks", to: "oncall", count: 2 },
      { from: "deploys/runbooks/db", to: "deploys/runbooks", count: 9 },
    ] as never;
    expect(connectedOf("deploys/runbooks", rows).map((c) => c.path)).toEqual(["oncall"]);
  });
});
