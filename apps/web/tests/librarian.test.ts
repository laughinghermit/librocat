/**
 * Ask Libro as the librarian's desk (convex/librarian.ts) and Show in the
 * dashboard (convex/show.ts), the pure parts: the questions and the
 * candidates they offer, how Jev's answers become an intent and its fills,
 * the decision against the bars, the reader call each intent makes, time
 * ranges where the asker is, the reply's shapes and addresses, and the
 * places `show` takes.
 */

import { describe, expect, test } from "vitest";
import type { Evaluation } from "../convex/jev";
import {
  ACT,
  absoluteLinks,
  type Candidates,
  decide,
  inGroup,
  LIBRARY_YES,
  LOCATES_YES,
  librarianQuestions,
  listOf,
  mostOf,
  NONE_BELOW,
  NOT_A_MEMBER,
  NOT_THE_LIBRARY,
  needsLocation,
  planOf,
  ROWS,
  type Row,
  rangeOf,
  revisionKept,
  shelvesFor,
  type Understanding,
  understand,
  understoodOf,
} from "../convex/librarian";
import { pending, placeOf, SHOW_MS } from "../convex/show";
import { locationHref, locationUrl } from "../src/lib/location-url";

const CANDS: Candidates = {
  members: [
    { userId: "u-maya", name: "Maya" },
    { userId: "u-ravi", name: "Ravi" },
  ],
  agents: ["Claude Code", "Codex"],
  folders: [
    { path: "platform", about: "Deploys, CI, and the servers", titles: ["Deploying the web app"] },
    { path: "billing", titles: [] },
    { path: "platform/runbooks", titles: ["Rolling back a deploy"] },
  ],
  concepts: [
    { id: "platform/runbooks/rollback", title: "Rolling back a deploy", description: "" },
    { id: "billing/price", title: "Team plan price", description: "What a seat costs." },
  ],
};

const choice = (key: string, p = 0.9) => ({
  type: "choice" as const,
  choice: key,
  probabilities: { [key]: p, zzz: 1 - p },
});
const noul = (p: number) => ({ type: "boolean" as const, probability: p });

/** An evaluation from a few answers: Choices by option, Nouls by probability. */
function ev(a: Record<string, [string, number] | number>): Evaluation {
  return {
    cost: 0,
    answers: Object.fromEntries(
      Object.entries(a).map(([id, x]) => [
        id,
        typeof x === "number" ? noul(x) : choice(x[0], x[1]),
      ]),
    ),
  };
}

const U = (over: Partial<Understanding> = {}): Understanding => ({
  intent: { key: "changed", p: 0.9 },
  library: 0.9,
  answerable: 0.9,
  ...over,
});

/** `library`'s answer: P(the log), the rest on the documents. */
const lib = (p: number) => ({
  type: "choice" as const,
  choice: p >= 0.5 ? "log" : "documents",
  probabilities: { log: p, documents: 1 - p },
});

describe("the questions", () => {
  const q = librarianQuestions(CANDS);

  test("library or content first, the report, answerable, and every fill, asked together", () => {
    expect(Object.keys(q).sort()).toEqual(
      [
        "agent",
        "answerable",
        "group",
        "library",
        "locates",
        "person",
        "report",
        "shelf",
        "shelf_for",
        "target",
        "target_stated",
        "type",
        "when",
      ].sort(),
    );
    expect(q.answerable?.type).toBe("boolean");
    expect(q.target_stated?.type).toBe("boolean");
    // The report's premise is stated: it picks among the reports only.
    expect(q.report?.instructions).toMatch(/^Assume/);
  });

  test("the reports, each fill with 'unspecified' first, and the candidates code offers", () => {
    const keys = (id: string) => {
      const x = q[id];
      return x?.type === "choice" ? Object.keys(x.criteria) : [];
    };
    expect(keys("library")).toEqual(["log", "documents"]);
    expect(keys("report")).toEqual(["needs", "changed", "where", "shelf_for", "stats", "who"]);
    expect(keys("person")).toEqual(["unspecified", "m0", "m1", "me", "other"]);
    expect(keys("agent")).toEqual(["unspecified", "a0", "a1"]);
    expect(keys("when")[0]).toBe("unspecified");
    expect(keys("group")[0]).toBe("unspecified");
    expect(keys("shelf")).toEqual(["unspecified", "f0", "f1", "f2"]);
    expect(keys("type")).toEqual(["unspecified", "Decision", "Note"]);
    expect(keys("target")).toEqual(["c0", "c1", "f0", "f1", "f2", "none"]);
    // Shelving offers the top folders only, each with what word search found on it.
    expect(keys("shelf_for")).toEqual(["s0", "s1", "none"]);
    const person = q.person;
    expect(person?.type === "choice" && person.criteria.m0).toContain("Maya");
  });

  test("a folder's scope note and the hits' titles go with it", () => {
    expect(shelvesFor(CANDS)[0]).toEqual({
      shelf: "platform",
      titles: ["Deploying the web app"],
      about: "Deploys, CI, and the servers",
    });
  });

  test("nothing to point at: no target questions", () => {
    const bare = librarianQuestions({ members: [], agents: [], folders: [], concepts: [] });
    expect(bare.target).toBeUndefined();
    expect(bare.target_stated).toBeUndefined();
    expect(bare.shelf_for).toBeUndefined();
    const person = bare.person;
    expect(person?.type === "choice" && Object.keys(person.criteria)).toEqual([
      "unspecified",
      "me",
      "other",
    ]);
  });
});

describe("reading the answers", () => {
  test("the report and the fills sure enough, each from the candidates", () => {
    const e = ev({
      report: ["changed", 0.8],
      answerable: 0.95,
      person: ["m1", 0.7],
      agent: ["a0", 0.6],
      when: ["last_week", 0.8],
      shelf: ["f2", 0.7],
      type: ["Decision", 0.9],
    });
    e.answers.library = lib(0.9);
    const u = understand(e, CANDS);
    expect(u).toEqual({
      intent: { key: "changed", p: 0.8 },
      library: 0.9,
      answerable: 0.95,
      person: { userId: "u-ravi", name: "Ravi" },
      agent: "Claude Code",
      when: "last_week",
      shelf: "platform/runbooks",
      type: "Decision",
    });
  });

  test("a fill under the bar, or 'unspecified', is left out", () => {
    const u = understand(
      ev({
        report: ["changed", 0.8],
        person: ["m0", 0.4],
        when: ["unspecified", 0.9],
        shelf: ["unspecified", 0.9],
        group: ["unspecified", 0.9],
      }),
      CANDS,
    );
    expect(u.person).toBeUndefined();
    expect(u.when).toBeUndefined();
    expect(u.shelf).toBeUndefined();
    expect(u.group).toBeUndefined();
  });

  test("me, and someone not in the library", () => {
    expect(understand(ev({ person: ["me", 0.8] }), CANDS).person).toBe("me");
    expect(understand(ev({ person: ["other", 0.8] }), CANDS).person).toBe("other");
  });

  test("a target only when the question names one (target_stated)", () => {
    const listed = understand(ev({ target: ["c0", 0.8], target_stated: 0.8 }), CANDS);
    expect(listed.target).toEqual({
      kind: "concept",
      id: "platform/runbooks/rollback",
      title: "Rolling back a deploy",
    });
    expect(
      understand(ev({ target: ["c0", 0.8], target_stated: 0.2 }), CANDS).target,
    ).toBeUndefined();
    expect(understand(ev({ target: ["f1", 0.8], target_stated: 0.8 }), CANDS).target).toEqual({
      kind: "folder",
      path: "billing",
    });
    expect(
      understand(ev({ target: ["none", 0.9], target_stated: 0.8 }), CANDS).target,
    ).toBeUndefined();
  });

  test("a shelf for something described, the shelving Choice's pick", () => {
    expect(understand(ev({ shelf_for: ["s1", 0.7] }), CANDS).shelfFor).toEqual({
      path: "billing",
      p: 0.7,
    });
    expect(understand(ev({ shelf_for: ["none", 0.9] }), CANDS).shelfFor).toBeUndefined();
  });

  test("no report answered: Ask's content, unsure; nothing says it's unanswerable", () => {
    const u = understand(ev({}), CANDS);
    expect(u.intent).toEqual({ key: "content", p: 0 });
    expect(u.library).toBe(0);
    expect(u.answerable).toBe(1);
  });
});

describe("the decision", () => {
  test("a librarian's report only when sure it's about the library, and of the report", () => {
    expect(decide(U(), 0)).toEqual({ intent: "changed", p: 0.9 });
    expect(decide(U({ library: 0.7 }), 0)).toEqual({ intent: "changed", p: 0.7 });
    expect(decide(U({ intent: { key: "changed", p: ACT - 0.01 } }), 0).intent).toBe("content");
    expect(decide(U({ library: LIBRARY_YES - 0.01 }), 0).intent).toBe("content");
  });

  test("none is composed: unanswerable, not about the library, and no concept answers", () => {
    const none = U({ library: 0.1, answerable: NONE_BELOW - 0.1 });
    expect(decide(none, 0.1)).toEqual({ intent: "none", p: 1 - none.answerable });
    expect(decide(none, 0.5).intent).toBe("content");
    expect(decide({ ...none, answerable: NONE_BELOW }, 0.1).intent).toBe("content");
    expect(decide({ ...none, library: 0.9 }, 0.1).intent).toBe("changed");
  });

  test("a place in the library, asked for in so many words, is a report whatever `library` says", () => {
    const where = U({ intent: { key: "where", p: 0.95 }, library: 0.3, locates: LOCATES_YES });
    expect(decide(where, 0.96)).toEqual({ intent: "where", p: LOCATES_YES });
    expect(decide({ ...where, intent: { key: "shelf_for", p: 0.9 } }, 0).intent).toBe("shelf_for");
    expect(decide({ ...where, locates: LOCATES_YES - 0.01 }, 0.96).intent).toBe("content");
    expect(decide({ ...where, intent: { key: "where", p: ACT - 0.01 } }, 0).intent).toBe("content");
    // Only places: what changed still needs `library`.
    expect(decide({ ...where, intent: { key: "changed", p: 0.95 } }, 0).intent).toBe("content");
  });

  test("content says how sure it is that it isn't about the library", () => {
    expect(decide(U({ library: 0.2 }), 0.9)).toEqual({ intent: "content", p: 0.8 });
  });
});

// Wednesday 2 December 2026, 10:00 UTC.
const NOW = Date.UTC(2026, 11, 2, 10);
const DAY = 86_400_000;

describe("time where the asker is", () => {
  test("today and yesterday are days, with their dates", () => {
    expect(rangeOf("today", NOW)).toEqual({
      since: Date.UTC(2026, 11, 2),
      until: Date.UTC(2026, 11, 3),
      day: "2026-12-02",
    });
    expect(rangeOf("yesterday", NOW).day).toBe("2026-12-01");
  });

  test("weeks start on Monday", () => {
    expect(rangeOf("this_week", NOW)).toEqual({ since: Date.UTC(2026, 10, 30) });
    expect(rangeOf("last_week", NOW)).toEqual({
      since: Date.UTC(2026, 10, 23),
      until: Date.UTC(2026, 10, 30),
    });
  });

  test("this month, the last 30 days, and any", () => {
    expect(rangeOf("this_month", NOW)).toEqual({ since: Date.UTC(2026, 11, 1) });
    expect(rangeOf("last_30_days", NOW)).toEqual({ since: NOW - 30 * DAY });
    expect(rangeOf("any", NOW)).toEqual({});
    expect(rangeOf(undefined, NOW)).toEqual({});
  });

  test("in the asker's timezone: 10:00 UTC is still the 1st in Pago Pago", () => {
    const hnl = -11 * 60; // UTC-11: 23:00 the day before
    const r = rangeOf("today", NOW, hnl);
    expect(r.day).toBe("2026-12-01");
    expect(r.since).toBe(Date.UTC(2026, 11, 1) + 11 * 3_600_000);
    // East of UTC: Tokyo's Monday starts on Sunday at 15:00 UTC.
    expect(rangeOf("this_week", NOW, 9 * 60).since).toBe(Date.UTC(2026, 10, 29, 15));
  });
});

describe("the reader each intent calls", () => {
  const opts = { now: NOW, me: "u-me" };

  test("what changed: the range, the person, the agent, the folder, the kind", () => {
    const u = U({
      person: { userId: "u-maya", name: "Maya" },
      agent: "Codex",
      when: "last_week",
      shelf: "platform",
      type: "Decision",
    });
    expect(planOf("changed", u, opts)).toEqual({
      reader: "history",
      since: Date.UTC(2026, 10, 23),
      until: Date.UTC(2026, 10, 30),
      userId: "u-maya",
      agent: "Codex",
      shelf: "platform",
      type: "Decision",
      title: "What changed",
    });
  });

  test("my changes are the asker's; a person not in the library is said so", () => {
    expect(planOf("changed", U({ person: "me" }), opts)).toMatchObject({ userId: "u-me" });
    expect(planOf("changed", U({ person: "other" }), opts)).toEqual({
      reader: "none",
      hint: NOT_A_MEMBER,
    });
    expect(planOf("who", U({ person: "other" }), opts)).toMatchObject({ reader: "none" });
  });

  test("no time given: the newest changes", () => {
    expect(planOf("changed", U(), opts)).toEqual({ reader: "history", title: "What changed" });
  });

  test("what waits: a kind of waiting, and the caller's shelf when no folder is named", () => {
    expect(planOf("needs", U(), opts)).toEqual({ reader: "needs", group: "any" });
    expect(planOf("needs", U({ group: "merges" }), { ...opts, scope: "billing" })).toEqual({
      reader: "needs",
      group: "merges",
      shelf: "billing",
    });
  });

  test("where: the place when Libro is sure which, else what the words found", () => {
    const target = { kind: "concept" as const, id: "a/b", title: "B" };
    expect(planOf("where", U({ target }), opts)).toEqual({ reader: "place", target });
    expect(planOf("where", U(), opts)).toMatchObject({ reader: "words" });
  });

  test("who: a concept's revisions, a folder's changes, or the hits' writers", () => {
    expect(planOf("who", U({ target: { kind: "concept", id: "a/b", title: "B" } }), opts)).toEqual({
      reader: "who",
      id: "a/b",
      title: "B",
    });
    expect(planOf("who", U({ target: { kind: "folder", path: "ops" } }), opts)).toMatchObject({
      reader: "history",
      shelf: "ops",
    });
    expect(planOf("who", U(), opts)).toMatchObject({ reader: "words" });
  });

  test("a shelf for it, or a plain no", () => {
    expect(planOf("shelf_for", U({ shelfFor: { path: "billing", p: 0.7 } }), opts)).toEqual({
      reader: "shelf_for",
      path: "billing",
    });
    expect(planOf("shelf_for", U(), opts)).toMatchObject({ reader: "none" });
  });

  test("numbers: the last 30 days unless a time is named", () => {
    expect(planOf("stats", U(), opts)).toEqual({ reader: "stats", since: NOW - 30 * DAY });
    expect(planOf("stats", U({ when: "this_month", shelf: "ops" }), opts)).toEqual({
      reader: "stats",
      since: Date.UTC(2026, 11, 1),
      shelf: "ops",
    });
  });

  test("content and none", () => {
    expect(planOf("content", U(), opts)).toEqual({ reader: "content" });
    expect(planOf("none", U(), opts)).toEqual({ reader: "none", hint: NOT_THE_LIBRARY });
  });
});

describe("what Libro understood", () => {
  test("in words, with only the fills its intent uses", () => {
    const u = U({ person: { userId: "u-maya", name: "Maya" }, when: "last_week", group: "merges" });
    expect(understoodOf(u, { intent: "changed", p: 0.876 })).toEqual({
      intent: "changed",
      probability: 0.88,
      person: "Maya",
      when: "last_week",
      line: "changes by Maya, last week",
    });
    expect(understoodOf(u, { intent: "needs", p: 0.8 })).toMatchObject({
      group: "merges",
      line: "likely duplicates",
    });
  });

  test("an agent, a folder, a kind", () => {
    const u = U({ agent: "Codex", shelf: "ops", type: "Decision", when: "today" });
    expect(understoodOf(u, { intent: "changed", p: 0.9 }).line).toBe(
      "changes to decisions by Codex in ops, today",
    );
  });
});

describe("the readers' pure parts", () => {
  test("each kind of waiting has its Needs you address", () => {
    expect(locationHref(needsLocation("approve"))).toBe("/dashboard/needs?kind=approve");
    expect(locationHref(needsLocation("stale"))).toBe("/dashboard/needs?kind=agent");
    expect(locationHref(needsLocation("any"))).toBe("/dashboard/needs");
  });

  test("which shelf items each kind of waiting holds", () => {
    const item = (kind: string, route: string, group: string) => ({ kind, route, group });
    expect(inGroup(item("edit", "person", "approve_change"), "approve")).toBe(true);
    expect(inGroup(item("supersede", "agent", "retire"), "merges")).toBe(true);
    expect(inGroup(item("stale", "agent", "confirm"), "stale")).toBe(true);
    expect(inGroup(item("stale", "agent", "confirm"), "any")).toBe(false);
    expect(inGroup(item("date", "person", "confirm"), "confirm")).toBe(true);
  });

  test("a change kept by person, agent, folder, and kind", () => {
    const r = {
      userId: "u1",
      client: "Claude Code (cli)",
      cid: "ops/deploy",
      frontmatter: { type: "Decision" },
    };
    expect(revisionKept(r, {})).toBe(true);
    expect(revisionKept(r, { userId: "u2" })).toBe(false);
    expect(revisionKept(r, { agent: "Claude Code" })).toBe(true);
    expect(revisionKept(r, { agent: "Codex" })).toBe(false);
    expect(revisionKept(r, { shelf: "ops" })).toBe(true);
    expect(revisionKept(r, { shelf: "billing" })).toBe(false);
    expect(revisionKept(r, { type: "Decision" })).toBe(true);
    expect(revisionKept(r, { type: "Note" })).toBe(false);
  });

  test("a list shows ROWS rows, counts them all, and says when there are more", () => {
    const row = (i: number): Row => ({
      id: `n/${i}`,
      title: `${i}`,
      dir: "n",
      updatedAt: i,
      by: null,
      client: null,
      link: `/dashboard/concepts/n/${i}`,
    });
    const rows = Array.from({ length: ROWS + 5 }, (_, i) => row(i));
    const l = listOf("T", rows, { root: "history" });
    expect(l).toMatchObject({
      title: "T",
      total: ROWS + 5,
      more: true,
      link: "/dashboard/history",
    });
    expect(l.rows).toHaveLength(ROWS);
    expect(listOf("T", [row(1)], { root: "history" }).more).toBeUndefined();
    expect(listOf("T", [row(1)], { root: "history" }, { total: 40 }).total).toBe(40);
    expect(listOf("T", [], { root: "history" }, { capped: true }).more).toBe(true);
  });

  test("who wrote most", () => {
    expect(mostOf(["Maya", "Ravi", "Maya", null])).toBe("Maya (2)");
    expect(mostOf([null])).toBeNull();
  });

  test("an agent's reply carries absolute addresses", () => {
    const r = absoluteLinks(
      {
        list: listOf("T", [], { root: "needs", group: "approve" }),
        stats: {
          title: "S",
          facts: [
            { label: "a", value: 1, link: "/dashboard/files" },
            { label: "b", value: 2 },
          ],
        },
      },
      "https://librocat.test/",
    );
    expect(r.list?.link).toBe("https://librocat.test/dashboard/needs?kind=approve");
    expect(r.stats?.facts.map((f) => f.link)).toEqual([
      "https://librocat.test/dashboard/files",
      undefined,
    ]);
  });
});

describe("addresses", () => {
  test("every place has one", () => {
    expect(locationHref({ root: "concepts" })).toBe("/dashboard/concepts");
    expect(locationHref({ root: "concepts", map: true })).toBe("/dashboard/concepts");
    expect(locationHref({ root: "concepts", folder: "platform/run books" })).toBe(
      "/dashboard/folders/platform/run%20books",
    );
    expect(locationHref({ root: "concepts", file: "ops/deploy" })).toBe(
      "/dashboard/concepts/ops/deploy",
    );
    expect(locationHref({ root: "needs", group: "merges", item: "p1" })).toBe(
      "/dashboard/needs/merges/p1",
    );
    expect(locationHref({ root: "files", kind: "pdf" })).toBe("/dashboard/files/pdf");
    expect(locationHref({ root: "files", file: "s1" })).toBe("/dashboard/files/all/s1");
    expect(locationHref({ root: "history", day: "2026-12-01", tz: 480 })).toBe(
      "/dashboard/history?from=2026-12-01&to=2026-12-01&tz=480",
    );
    expect(locationHref({ root: "search", q: "roll back" })).toBe(
      "/dashboard/search?q=roll%20back",
    );
    expect(locationUrl("https://librocat.test/", { root: "needs" })).toBe(
      "https://librocat.test/dashboard/needs",
    );
  });
});

describe("show", () => {
  test("one place, each checked for shape", () => {
    expect(placeOf({ id: "ops/deploy" })).toEqual({ root: "concepts", file: "ops/deploy" });
    expect(placeOf({ dir: "/platform/" })).toEqual({ root: "concepts", folder: "platform" });
    expect(placeOf({ dir: "" })).toEqual({ root: "concepts" });
    expect(placeOf({ source: "s1" })).toEqual({ root: "files", file: "s1" });
    expect(placeOf({ needs: "merges" })).toEqual({ root: "needs", group: "merges" });
    expect(placeOf({ needs: "all" })).toEqual({ root: "needs" });
    expect(placeOf({ history: "2026-12-01" })).toEqual({ root: "history", day: "2026-12-01" });
    expect(placeOf({ query: " rollback " })).toEqual({ root: "search", q: "rollback" });
  });

  test("none, two, or a wrong shape: a message the agent can act on", () => {
    expect(() => placeOf({})).toThrow(/one of/);
    expect(() => placeOf({ id: "a", dir: "b" })).toThrow(/one of/);
    expect(() => placeOf({ needs: "everything" })).toThrow(/needs/);
    expect(() => placeOf({ history: "last week" })).toThrow(/YYYY-MM-DD/);
    expect(() => placeOf({ id: " " })).toThrow(/empty/);
  });

  test("a pointer waits ten minutes", () => {
    expect(pending(NOW, NOW + SHOW_MS - 1)).toBe(true);
    expect(pending(NOW, NOW + SHOW_MS)).toBe(false);
  });
});

describe("the judge's desk cases (judgeCases.ts)", () => {
  test("twenty or more: each intent twice, each fill twice, near-misses and declines", async () => {
    const { DESK_CASES } = await import("../convex/judgeCases");
    expect(DESK_CASES.length).toBeGreaterThanOrEqual(20);
    const count = (f: (w: (typeof DESK_CASES)[number]["want"]) => boolean) =>
      DESK_CASES.filter((c) => f(c.want)).length;
    for (const intent of [
      "content",
      "needs",
      "changed",
      "where",
      "shelf_for",
      "stats",
      "who",
      "none",
    ]) {
      expect(
        count((w) => w.intent === intent),
        intent,
      ).toBeGreaterThanOrEqual(2);
    }
    for (const fill of [
      "person",
      "agent",
      "when",
      "shelf",
      "group",
      "target",
      "shelfFor",
    ] as const) {
      expect(
        count((w) => w[fill] !== undefined && w[fill] !== null),
        fill,
      ).toBeGreaterThanOrEqual(2);
    }
    expect(count((w) => w.type !== undefined)).toBeGreaterThanOrEqual(2);
    expect(count((w) => w.person === "other")).toBeGreaterThanOrEqual(1);
    expect(count((w) => w.when === null)).toBeGreaterThanOrEqual(1);
  });

  test("eight held-out cases, in other words than the tuned ones", async () => {
    const { DESK_CASES, DESK_HELD_OUT } = await import("../convex/judgeCases");
    expect(DESK_HELD_OUT).toHaveLength(8);
    const tuned = new Set(DESK_CASES.map((c) => c.question));
    for (const c of DESK_HELD_OUT) expect(tuned.has(c.question), c.name).toBe(false);
  });

  test("a case scores right only when the intent and every named fill match", async () => {
    const { deskScore } = await import("../convex/judgeCases");
    const u = U({ person: { userId: "u", name: "Maya" }, when: "last_week" });
    expect(
      deskScore(u, "changed", { intent: "changed", person: "Maya", when: "last_week" }).ok,
    ).toBe(true);
    expect(deskScore(u, "changed", { intent: "changed", person: "Maya", when: null }).ok).toBe(
      false,
    );
    expect(deskScore(u, "content", { intent: "changed" }).ok).toBe(false);
  });
});
