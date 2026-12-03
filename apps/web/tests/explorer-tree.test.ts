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
  decidesHere,
  fileHref,
  folderHref,
  historyHref,
  hrefOf,
  needsHref,
  needsMark,
  needsYou,
  placeOf,
  searchHref,
  TREE_FILES,
  UNFILED,
  UNFILED_HREF,
  wayTo,
} from "../src/lib/explorer";
import { nearestPeriod, periodChildren, type Span, valueOfSpan } from "../src/lib/history-periods";
import { locationHref } from "../src/lib/location-url";
import {
  ADMIN_DECIDES,
  AGENT_WORDS,
  decisionOf,
  itemHref,
  NEED_WORDS,
  nameOf,
  waitsLine,
  waitsWord,
  whatOf,
} from "../src/lib/need-words";
import { mayAsk, SHOWN_APART, shownKey, shownWords } from "../src/lib/shown";
import { codingAgents, connectChoices } from "../src/lib/site";
import {
  fileKids,
  folderKids,
  kindNodes,
  needKids,
  needKinds,
  periodKids,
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
    expect(historyHref({ from: "2026-12-01", to: "2026-12-06", tz: 300 })).toBe(
      locationHref({ root: "history", from: "2026-12-01", to: "2026-12-06", tz: 300 }),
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
      "/dashboard/history?from=2026-12-01&to=2026-12-01",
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

  test("Needs you in the tree is its kinds: the tree shows groups, the pane shows items", () => {
    const groups = [
      { group: "approve_change", label: "Change requests", count: 2 },
      { group: "check_merge", label: "Merges", count: 0 },
      { group: "confirm", label: "Confirm", count: 3 },
      { group: "retire", label: "Retire", count: 0 },
    ];
    const { nodes, more } = needKinds(groups, 4, true);
    // Only kinds with something in them, in the list's order; what waits for an agent last.
    expect(nodes.map((n) => n.name)).toEqual([
      "Change requests",
      "Confirm",
      "Waiting for your agent",
    ]);
    expect(more).toBeUndefined();
    expect(nodes[1]).toEqual({
      value: "needs/confirm",
      href: "/dashboard/needs?kind=confirm",
      name: "Confirm",
      label: "Confirm, 3 items",
      kind: "folder",
      needs: 3,
    });
    // No row opens: a kind is its list. The agent's kind never has the dot.
    expect(nodes.some((n) => n.branch)).toBe(false);
    expect(nodes[2]).toMatchObject({ value: "needs/agent", href: "/dashboard/needs?kind=agent" });
    expect(nodes[2]?.needs).toBeUndefined();
    // Someone who decides nothing sees the kinds, no dots.
    expect(needKinds(groups, 0, false).nodes.map((n) => n.needs)).toEqual([undefined, undefined]);
    expect(needKinds([], 0, true).nodes).toEqual([]);
    // From Needs you's own read too, the same nodes under `needs`.
    const kids = needKids(
      { groups, waiting_for_agent: { count: 4, questions: [], files: [], returned: 0 } } as never,
      true,
    );
    expect(Object.keys(kids)).toEqual(["needs"]);
    expect(kids.needs).toEqual(needKinds(groups, 4, true));
  });

  test("what needs the person is what they decide", () => {
    const t = (decides: boolean, role: string, count = 3) => ({
      decides,
      role,
      needs: { count },
    });
    expect(needsYou(t(true, "admin"))).toBe(3);
    expect(needsYou(t(true, "editor"))).toBe(3);
    // An Editor while the library asks an Admin to approve; a Reader, whatever the setting.
    expect(needsYou(t(false, "editor"))).toBe(0);
    expect(needsYou(t(true, "reader"))).toBe(0);
    expect(decidesHere(t(true, "reader"))).toBe(false);
    expect(decidesHere(t(true, "admin"))).toBe(true);
  });

  test("History opens by year, then month, then week, then day", () => {
    const years = periodKids("year", null, ["2026", "2025"], 0);
    expect(years.history?.nodes.map((n) => [n.value, n.name, n.kind, n.branch])).toEqual([
      ["year:2026", "2026", "folder", true],
      ["year:2025", "2025", "folder", true],
    ]);
    expect(years.history?.nodes[0]?.href).toBe("/dashboard/history?from=2026-01-01&to=2026-12-31");
    const months = periodKids("month", "2026", ["2026-12", "2026-11"], 300);
    expect(months["year:2026"]?.nodes.map((n) => [n.value, n.name, n.label])).toEqual([
      ["month:2026-12", "December", "December 2026"],
      ["month:2026-11", "November", "November 2026"],
    ]);
    expect(months["year:2026"]?.nodes[1]?.href).toBe(
      "/dashboard/history?from=2026-11-01&to=2026-11-30&tz=300",
    );
    // A month's days come in one read: its weeks, and each week's days, newest first.
    const days = periodKids("day", "2026-12", ["2026-12-09", "2026-12-02", "2026-12-01"], 0);
    expect(Object.keys(days)).toEqual(["month:2026-12", "week:2026-12-07", "week:2026-12-01"]);
    expect(days["month:2026-12"]?.nodes.map((n) => [n.value, n.name, n.kind])).toEqual([
      ["week:2026-12-07", "Dec 7 – 13", "folder"],
      ["week:2026-12-01", "Dec 1 – 6", "folder"],
    ]);
    expect(days["week:2026-12-01"]?.nodes.map((n) => [n.value, n.name, n.kind, n.icon])).toEqual([
      ["day:2026-12-02", "Dec 2, 2026", "file", "day"],
      ["day:2026-12-01", "Dec 1, 2026", "file", "day"],
    ]);
    expect(days["week:2026-12-01"]?.nodes[0]?.href).toBe(
      "/dashboard/history?from=2026-12-02&to=2026-12-02",
    );
    expect(days["month:2026-12"]?.nodes[1]?.label).toBe("Week of Dec 1 – 6, 2026");
    // No counts on a period's row.
    expect(days["month:2026-12"]?.nodes.every((n) => n.needs === undefined)).toBe(true);
  });

  test("History's tree children are the pane's rows, at every level, newest first", () => {
    const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-07", "2026-12-08"];
    const levels: [Span | undefined, Parameters<typeof periodKids>[0], string | null, string[]][] =
      [
        [undefined, "year", null, ["2025", "2026"]],
        [{ from: "2026-01-01", to: "2026-12-31" }, "month", "2026", ["2026-11", "2026-12"]],
        [{ from: "2026-12-01", to: "2026-12-31" }, "day", "2026-12", days.slice(1)],
        [{ from: "2026-12-07", to: "2026-12-13" }, "day", "2026-12", days.slice(1)],
      ];
    for (const [span, unit, of, keys] of levels) {
      const kids = periodKids(unit, of, keys, 0);
      const parent = span ? (valueOfSpan(span) as string) : "history";
      const pane = periodChildren(span, keys).map((p) => p.value);
      expect(
        kids[parent]?.nodes.map((n) => n.value),
        parent,
      ).toEqual(pane);
      // Newest first.
      expect(pane).toEqual([...pane].sort().reverse());
    }
    // A week's rows are its days, the leaves.
    expect(periodChildren({ from: "2026-12-07", to: "2026-12-13" }, days)).toMatchObject([
      { value: "day:2026-12-08", name: "Dec 8, 2026", day: true },
      { value: "day:2026-12-07", name: "Dec 7, 2026", day: true },
    ]);
  });

  test("an address that is no period shows the smallest that holds it", () => {
    expect(nearestPeriod({ from: "2026-12-02", to: "2026-12-04" })).toEqual({
      from: "2026-12-01",
      to: "2026-12-06",
    });
    expect(nearestPeriod({ from: "2026-12-02", to: "2026-12-20" })).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(nearestPeriod({ from: "2026-02-02", to: "2026-12-20" })).toEqual({
      from: "2026-01-01",
      to: "2026-12-31",
    });
    expect(nearestPeriod({ from: "2025-12-02", to: "2026-01-20" })).toBeUndefined();
    expect(nearestPeriod({ from: "2026-12-02", to: "2026-12-02" })).toEqual({
      from: "2026-12-02",
      to: "2026-12-02",
    });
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

  test("one table says what an item asks: its row's What, a folder's column, a concept's notice", () => {
    expect(waitsWord("shelve")).toBe("Move");
    expect(waitsWord("merge")).toBe("Possible duplicate");
    expect(waitsWord("date")).toBe("Review date");
    expect(waitsWord("something-new")).toBe("Decide");
    expect(waitsLine("merge")).toBe("Needs you: Possible duplicate");
    expect(waitsLine("edit")).toBe("Needs you: Edit");
    expect(Object.keys(NEED_WORDS).sort()).toEqual(
      [
        "add",
        "date",
        "delete",
        "deprecate",
        "edit",
        "gap",
        "merge",
        "related",
        "shelve",
        "stale",
        "supersede",
        "synonym",
      ].sort(),
    );
    expect(AGENT_WORDS).toEqual({
      note: "Note for agents",
      question: "No answer yet",
      file: "Not cited yet",
    });
    const item = (over: Record<string, unknown>) =>
      ({ id: "p1", kind: "date", subject: "billing/trial", target: null, ...over }) as never;
    // The detail that makes the ask plain, and nothing said twice.
    expect(whatOf(item({ target: "2027-03-02" }))).toBe("Review by Mar 2, 2027");
    expect(whatOf(item({ kind: "shelve", target: "product" }))).toBe("Move to product");
    expect(whatOf(item({ kind: "edit", changes: 3 }))).toBe("3 changes");
    expect(whatOf(item({ kind: "edit", changes: 1 }))).toBe("Edit");
    expect(whatOf(item({ kind: "synonym", subject: "k8s", target: "kubernetes" }))).toBe(
      "Same tag?",
    );
    expect(itemHref({ id: "p1", kind: "shelve", group: "confirm" })).toContain("/dashboard/needs");
  });

  test("who decides is said only to a member who can't: never to an Admin", () => {
    const admin = { decides: true, reader: false };
    const editor = { decides: false, reader: false };
    const reader = { decides: false, reader: true };
    const person = { route: "person", kind: "merge" };
    const agent = { route: "agent", kind: "merge" };
    expect(decisionOf(person, admin)).toBe("decide");
    expect(decisionOf(person, editor)).toBe("who");
    expect(decisionOf(person, reader)).toBeNull();
    // Their own request is theirs to withdraw, whoever approves.
    expect(decisionOf({ route: "person", kind: "edit", yours: true }, editor)).toBe("decide");
    // What waits for an agent: nothing in the person's lists, a Dismiss in its own.
    expect(decisionOf(agent, admin)).toBeNull();
    expect(decisionOf(agent, editor)).toBeNull();
    expect(decisionOf(agent, { ...admin, agentList: true })).toBe("dismiss");
    expect(decisionOf(agent, { ...editor, agentList: true })).toBeNull();
    expect(decisionOf({ route: "agent", kind: "edit" }, { ...admin, agentList: true })).toBeNull();
    expect(ADMIN_DECIDES).toBe("An Admin approves this");
  });

  test("an item is called by its concept's own title, no prefix", () => {
    const titles = { "billing/trial": "Trials last 14 days" };
    const item = (over: Record<string, unknown>) =>
      ({ id: "p1", kind: "date", subject: "billing/trial", target: null, ...over }) as never;
    expect(nameOf(item({}), titles)).toBe("Trials last 14 days");
    expect(nameOf(item({ kind: "synonym", subject: "k8s", target: "kubernetes" }), titles)).toBe(
      "k8s → kubernetes",
    );
    // A request of several is its own title; a new concept of one, the title it would have.
    const parts = [
      { id: "a", kind: "edit", subject: "billing/trial", title: null },
      { id: "b", kind: "add", subject: "api/queue", title: "The job queue" },
    ];
    expect(nameOf(item({ kind: "edit", title: "Move retries", parts }), titles)).toBe(
      "Move retries",
    );
    expect(
      nameOf(item({ kind: "add", subject: "api/queue", parts: [parts[1]], title: "x" }), titles),
    ).toBe("The job queue");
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

  test("one change of a request, and one change of a day, each have an address the tree finds", async () => {
    const { placeOf, partHref, changeHref } = await import("../src/lib/explorer");
    expect(partHref("b1", "p2")).toBe("/dashboard/needs/approve/b1#p2");
    expect(partHref("p3", "p3")).toBe("/dashboard/needs/approve/p3");
    // One change of a request marks its kind in the tree, as its request's page does.
    expect(placeOf("/dashboard/needs/approve/b1/p2")).toEqual({
      root: "needs",
      value: "needs/approve",
      parent: "needs",
    });
    expect(changeHref("2026-12-02", 3, "api/keys")).toBe(
      "/dashboard/history/2026-12-02/3/api/keys",
    );
    // A version's address names its day: that day is marked, under its week.
    expect(placeOf("/dashboard/history/2026-12-02/3/api/keys")).toEqual({
      root: "history",
      value: "day:2026-12-02",
      parent: "week:2026-12-01",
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
