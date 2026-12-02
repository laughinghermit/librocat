/**
 * The explorer's tree, its one URL builder, Ask's address, an agent's
 * "show" picked up, and Connect's choices: the pure parts.
 */
import { describe, expect, test } from "vitest";
import { aboutFrom } from "../convex/folders";
import {
  askHref,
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
} from "../src/lib/explorer";
import { locationHref } from "../src/lib/location-url";
import { mayAsk, SHOWN_APART, shownKey, shownWords } from "../src/lib/shown";
import { codingAgents, connectChoices } from "../src/lib/site";
import {
  fileKids,
  folderKids,
  historyKids,
  kindNodes,
  needGroups,
  needKids,
} from "../src/lib/tree-nodes";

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
    expect(placeOf(hrefOf({ root: "needs", group: "approve" }))?.value).toBe("needs/approve");
    expect(placeOf(hrefOf({ root: "history", day: "2026-12-01" }))?.value).toBe(
      "history/2026-12-01",
    );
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

  test("Needs you's folders are the groups with something waiting, and what waits for an agent", () => {
    const groups = [
      { group: "approve_change", label: "Approve changes", count: 2 },
      { group: "check_merge", label: "Check merges", count: 0 },
    ];
    expect(needGroups(groups, 3).map((n) => [n.value, n.kind, n.label])).toEqual([
      ["needs/approve", "folder", "Approve changes, folder, 2 items"],
      ["needs/agent", "folder", "Waiting for your agent, folder, 3 items"],
    ]);
    expect(needGroups(groups, 0)).toHaveLength(1);
  });

  test("each item is a file under its group: a request by its request, the rest by their id", () => {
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
    const kids = needKids(data, true);
    expect(kids.needs?.nodes.map((n) => n.value)).toEqual([
      "needs/approve",
      "needs/confirm",
      "needs/agent",
    ]);
    expect(kids["needs/confirm"]?.nodes).toEqual([
      {
        value: "need:p1",
        href: "/dashboard/needs/confirm?item=p1",
        name: "Needs a review date: Trials last 14 days",
        label: "Needs a review date: Trials last 14 days, item",
        kind: "file",
        icon: "concept",
      },
    ]);
    expect(kids["needs/approve"]?.nodes[0]).toMatchObject({
      value: "need:r9",
      href: "/dashboard/needs/approve/r9",
      icon: "change",
    });
    expect(kids["needs/agent"]?.nodes.map((n) => n.value)).toEqual(["question:k1", "need:p3"]);
    // One group's call says nothing of the groups it didn't read.
    expect(needKids(data, false)).not.toHaveProperty("needs");
    expect(needKids(data, false)).not.toHaveProperty("needs/merges");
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
      href: "/dashboard/files/pdf?open=s1",
      label: "Pricing deck, file",
    });
    expect(kids["files/pdf"]?.more).toEqual({ href: "/dashboard/files/pdf", total: 30 });
  });

  test("History's days are folders named by their date, each change a file at its version", () => {
    const at = Date.UTC(2026, 11, 2, 12);
    const kids = historyKids(
      {
        days: [{ day: "2026-12-02", count: 1 }],
        rows: [{ key: "r1", id: "api/keys", cid: "c1", title: "API keys", revision: 3, at }],
        cursor: null,
      } as never,
      0,
    );
    const day = kids.history?.nodes[0];
    expect(day?.value).toBe("history/2026-12-02");
    expect(day?.kind).toBe("folder");
    expect(day?.name).toMatch(/^Dec 2/);
    expect(day?.name).not.toMatch(/Today|Yesterday/);
    expect(kids["history/2026-12-02"]?.nodes[0]).toMatchObject({
      // A change's address is under its day, so the tree keeps it selected under History.
      value: "change:3/api/keys",
      href: "/dashboard/history/2026-12-02/3/api/keys",
      label: "API keys, change",
    });
  });
});

describe("the green dot", () => {
  test("a file needs you; a folder says how many wait inside; nothing waiting, no dot", () => {
    expect(needsMark(1, false)).toBe("Needs you");
    expect(needsMark(3, true)).toBe("Needs you: 3 waiting inside");
    expect(needsMark(0, true)).toBeUndefined();
    expect(needsMark(undefined, false)).toBeUndefined();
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
    // A row-only item's address is its group's, with the row named.
    expect(locationHref({ root: "needs", group: "confirm", item: "p 1", row: true })).toBe(
      "/dashboard/needs/confirm?item=p%201",
    );
    expect(locationHref({ root: "needs", item: "p1", row: true })).toBe("/dashboard/needs");
  });

  test("an item's link follows it", async () => {
    const { itemHref } = await import("../src/lib/need-words");
    expect(itemHref({ kind: "synonym", group: "confirm", id: "p1" })).toBe(
      "/dashboard/needs/confirm?item=p1",
    );
    expect(itemHref({ kind: "deprecate", group: "retire", id: "p2" })).toBe(
      "/dashboard/needs/retire?item=p2",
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
    const kids = needKids(data, true);
    const [several, one] = kids["needs/approve"]?.nodes ?? [];
    expect(several).toMatchObject({
      value: "needs/approve/b1",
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
    expect(kids["needs/approve/b1"]?.nodes).toMatchObject([
      { value: "part:p1", name: "API keys", mark: "M", href: "/dashboard/needs/approve/b1#p1" },
      { value: "part:p2", name: "The job queue", mark: "A", label: "The job queue, new" },
    ]);
    // A person's note for agents is a file under Waiting for your agent, leading to what it's on.
    expect(kids["needs/agent"]?.nodes[0]).toMatchObject({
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
      parent: "needs/approve/b1",
    });
    expect(changeHref("2026-12-02", 3, "api/keys")).toBe(
      "/dashboard/history/2026-12-02/3/api/keys",
    );
    expect(placeOf("/dashboard/history/2026-12-02/3/api/keys")).toEqual({
      root: "history",
      value: "change:3/api/keys",
      parent: "history/2026-12-02",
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
