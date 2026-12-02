/**
 * The demo library's data (convex/demo.ts) holds together before anything
 * seeds it: ids unique and valid, every link and see-also lands on a
 * concept, every cite on a kept file, the folders as the explorer needs
 * them, two months of changes by four people, and something in every
 * group of Needs you. No credential-shaped text anywhere.
 */

import { canonicalId, extractLinks, findSecret, isReservedId } from "@librocat/core/format";
import { THESAURUS_ID } from "@librocat/core/library";
import { describe, expect, test } from "vitest";
import {
  DEMO_AGENTS,
  DEMO_FOLDERS,
  DEMO_CHANGE,
  DEMO_CONCEPTS,
  DEMO_HISTORY,
  DEMO_OUT_OF_DATE,
  DEMO_PEOPLE,
  DEMO_PROPOSALS,
  DEMO_QUESTIONS,
  DEMO_REQUEST,
  DEMO_SENT_BACK,
  DEMO_SOURCES,
  demoSteps,
  linked,
  linksIn,
} from "../convex/demo";
import { ABOUT_MAX, dirOf, mapOf, tallyFolders } from "../convex/folders";
import { groupOf, routeOf } from "../convex/routing";

const ids = new Set(DEMO_CONCEPTS.map((c) => c.id));
const sources = new Set(DEMO_SOURCES.map((s) => s.id));
const top = (id: string) => (id.includes("/") ? (id.split("/")[0] as string) : "");

describe("the demo's concepts", () => {
  test("ids are unique, valid, and nest", () => {
    expect(ids.size).toBe(DEMO_CONCEPTS.length);
    expect(DEMO_CONCEPTS.length).toBeGreaterThanOrEqual(110);
    expect(DEMO_CONCEPTS.length).toBeLessThanOrEqual(130);
    for (const c of DEMO_CONCEPTS) {
      expect(canonicalId(c.id), c.id).toBe(c.id);
      expect(isReservedId(c.id), c.id).toBe(false);
      expect(c.id).not.toBe(THESAURUS_ID);
      expect(c.id, c.id).toMatch(/^[a-z0-9][a-z0-9/-]*[a-z0-9]$/);
    }
    // Six top folders, three or more of them two or three deep, and a few at the root.
    const tops = new Set(DEMO_CONCEPTS.map((c) => top(c.id)).filter(Boolean));
    expect([...tops].sort()).toEqual([
      "api",
      "billing",
      "decisions",
      "deploys",
      "oncall",
      "product",
    ]);
    const deep = new Set(
      DEMO_CONCEPTS.filter((c) => c.id.split("/").length >= 3).map((c) => top(c.id)),
    );
    expect(deep.size).toBeGreaterThanOrEqual(3);
    expect(DEMO_CONCEPTS.some((c) => c.id.split("/").length === 4)).toBe(true);
    const unfiled = DEMO_CONCEPTS.filter((c) => !c.id.includes("/"));
    expect(unfiled.length).toBeGreaterThanOrEqual(3);
    expect(unfiled.length).toBeLessThanOrEqual(5);
    // Both types; titles and bodies that read as documentation.
    expect(new Set(DEMO_CONCEPTS.map((c) => c.type))).toEqual(new Set(["Decision", "Note"]));
    for (const c of DEMO_CONCEPTS) {
      expect(c.title.length, c.id).toBeGreaterThan(5);
      expect(c.description.length, c.id).toBeGreaterThan(20);
      expect(c.body.length, c.id).toBeGreaterThan(40);
    }
    expect(DEMO_CONCEPTS.filter((c) => c.body.includes("```")).length).toBeGreaterThanOrEqual(5);
    expect(DEMO_CONCEPTS.filter((c) => c.body.includes("## ")).length).toBeGreaterThanOrEqual(5);
  });

  test("every link and see-also lands on a concept, and every cite on a kept file", () => {
    for (const c of DEMO_CONCEPTS) {
      for (const t of linksIn(c.body)) expect(ids.has(t), `${c.id} links ${t}`).toBe(true);
      // Written out, the links are the ones the library extracts.
      expect(new Set(extractLinks(linked(c.body), c.id))).toEqual(new Set(linksIn(c.body)));
      for (const r of c.related ?? []) expect(ids.has(r), `${c.id} relates ${r}`).toBe(true);
      for (const s of c.sources ?? []) {
        expect(sources.has(s.replace(/^source:/, "")), `${c.id} cites ${s}`).toBe(true);
      }
    }
    const later = [
      ...DEMO_HISTORY.map((h) => ({ id: h.id, body: h.change.body ?? "" })),
      { id: DEMO_CHANGE.id, body: DEMO_CHANGE.body },
      ...DEMO_REQUEST.changes.map((c) =>
        c.kind === "add"
          ? { id: c.change.id, body: c.change.body }
          : { id: c.id, body: "body" in c.change ? c.change.body : "" },
      ),
    ];
    for (const { id, body } of later) {
      for (const t of extractLinks(body, id)) expect(ids.has(t), `${id} links ${t}`).toBe(true);
    }
    for (const id of [
      DEMO_CHANGE.id,
      DEMO_SENT_BACK.id,
      DEMO_OUT_OF_DATE.id,
      ...DEMO_HISTORY.map((h) => h.id),
      ...DEMO_REQUEST.changes.flatMap((c) => (c.kind === "edit" ? [c.id] : [])),
    ]) {
      expect(ids.has(id), id).toBe(true);
    }
    for (const q of DEMO_QUESTIONS) {
      for (const f of [...q.found, ...(q.opened ? [q.opened] : [])])
        expect(ids.has(f), f).toBe(true);
    }
    // A new concept's id is free, and its folder is a real one.
    const add = DEMO_REQUEST.changes.find((c) => c.kind === "add");
    expect(add && ids.has(add.change.id)).toBe(false);
    expect(add && dirOf(add.change.id)).toBe("decisions");
  });

  test("every folder has a one-sentence scope note", () => {
    const dirs = new Set<string>();
    for (const c of DEMO_CONCEPTS) {
      for (let d = dirOf(c.id); d; d = dirOf(d)) dirs.add(d);
    }
    expect(Object.keys(DEMO_FOLDERS).sort()).toEqual([...dirs].sort());
    for (const [path, about] of Object.entries(DEMO_FOLDERS)) {
      expect(about.length, path).toBeLessThanOrEqual(ABOUT_MAX);
      expect(about, path).toMatch(/^[A-Z].*\.$/);
    }
  });

  test("every top folder connects to at least two others, by uneven weights", () => {
    const tally = tallyFolders(
      { folders: [], links: [] },
      DEMO_CONCEPTS.map((c, i) => ({
        cid: c.id,
        links: linksIn(c.body),
        frontmatter: c.related ? { related: c.related } : {},
        _creationTime: i,
      })),
    );
    const tops = tally.folders.filter((f) => !f.path.includes("/"));
    const map = mapOf(tops, tally.links);
    for (const n of map.nodes) {
      const degree = map.edges.filter((e) => e.from === n.path || e.to === n.path).length;
      expect(degree, n.path).toBeGreaterThanOrEqual(2);
    }
    expect(new Set(map.edges.map((e) => e.count)).size).toBeGreaterThan(3);
  });

  test("two months of changes over at least 15 days, by four people and three agents", () => {
    const days = new Set([...DEMO_CONCEPTS.map((c) => c.age), ...DEMO_HISTORY.map((h) => h.days)]);
    expect(days.size).toBeGreaterThanOrEqual(15);
    expect(Math.max(...days)).toBeLessThanOrEqual(60);
    expect(Math.min(...days)).toBe(0);
    expect(new Set(DEMO_CONCEPTS.map((c) => c.by)).size).toBe(4);
    expect(new Set(DEMO_CONCEPTS.map((c) => c.agent))).toEqual(new Set(DEMO_AGENTS));
    expect(DEMO_PEOPLE.map((p) => p.role).sort()).toEqual(["admin", "admin", "member", "reader"]);
    // An edit comes after its concept was written; several concepts have 2 to 4 revisions.
    const age = new Map(DEMO_CONCEPTS.map((c) => [c.id, c.age]));
    for (const h of DEMO_HISTORY) expect(h.days, h.id).toBeLessThanOrEqual(age.get(h.id) as number);
    const revisions = new Map<string, number>();
    for (const c of DEMO_CONCEPTS) revisions.set(c.id, 1 + (c.related ? 1 : 0));
    for (const h of DEMO_HISTORY) revisions.set(h.id, (revisions.get(h.id) ?? 1) + 1);
    const several = [...revisions.values()].filter((n) => n >= 2 && n <= 4);
    expect(several.length).toBeGreaterThanOrEqual(5);
  });
});

describe("the seed's order of writes", () => {
  test("no step names a concept an earlier step didn't write, and Needs you comes after them all", () => {
    const now = Date.UTC(2026, 11, 2, 9, 0);
    const steps = demoSteps(now);
    expect(steps.filter((s) => s.kind === "create")).toHaveLength(DEMO_CONCEPTS.length);
    const written = new Set<string>();
    let last = 0;
    for (const s of steps) {
      expect(s.at, `${s.kind} ${s.id}`).toBeGreaterThanOrEqual(last);
      expect(s.at, `${s.kind} ${s.id}`).toBeLessThan(now);
      last = s.at;
      if (s.kind === "create") {
        expect(written.has(s.id), `${s.id} written twice`).toBe(false);
        written.add(s.id);
        continue;
      }
      // An update refuses a concept that isn't there, and a see-also naming one.
      expect(written.has(s.id), `${s.kind} on ${s.id} before it was written`).toBe(true);
      if (s.kind === "related") {
        for (const r of DEMO_CONCEPTS[s.n]?.related ?? []) {
          expect(written.has(r), `${s.id}'s see-also ${r} before it was written`).toBe(true);
        }
      }
    }
    // What the last step names (proposals, requests, questions) is all written by then.
    for (const p of DEMO_PROPOSALS) {
      if (p.kind !== "synonym") expect(written.has(p.subject), p.subject).toBe(true);
    }
    for (const id of [DEMO_CHANGE.id, DEMO_SENT_BACK.id, DEMO_OUT_OF_DATE.id]) {
      expect(written.has(id), id).toBe(true);
    }
    // The same order on every run of the same moment.
    expect(demoSteps(now)).toEqual(steps);
  });
});

describe("the demo's files and Needs you", () => {
  test("twelve kept files of four kinds, some cited and some not", () => {
    expect(DEMO_SOURCES).toHaveLength(12);
    expect(new Set(DEMO_SOURCES.map((s) => s.id)).size).toBe(12);
    expect(new Set(DEMO_SOURCES.map((s) => s.kind)).size).toBe(4);
    const cited = new Set(DEMO_CONCEPTS.flatMap((c) => c.sources ?? []).map((s) => s.slice(7)));
    expect(DEMO_SOURCES.filter((s) => !cited.has(s.id)).length).toBeGreaterThanOrEqual(1);
    expect(DEMO_SOURCES.filter((s) => cited.has(s.id)).length).toBeGreaterThanOrEqual(6);
  });

  test("something in every group, two sure of one kind, and some for an agent", () => {
    const groups = new Set([...DEMO_PROPOSALS.map((p) => groupOf(p)), groupOf({ kind: "edit" })]);
    expect(groups).toEqual(new Set(["approve_change", "check_merge", "confirm", "retire"]));
    const sure = DEMO_PROPOSALS.filter((p) => p.sure && routeOf(p) === "person");
    expect(sure.filter((p) => p.kind === "related").length).toBeGreaterThanOrEqual(2);
    expect(DEMO_PROPOSALS.filter((p) => routeOf(p) === "agent").length).toBeGreaterThanOrEqual(2);
    expect(DEMO_PROPOSALS.some((p) => p.taken)).toBe(true);
    expect(DEMO_PROPOSALS.some((p) => p.done)).toBe(true);
    for (const p of DEMO_PROPOSALS) {
      if (p.kind === "synonym") continue;
      expect(ids.has(p.subject), p.subject).toBe(true);
      if (p.target && ["merge", "supersede", "related"].includes(p.kind)) {
        expect(ids.has(p.target), p.target).toBe(true);
      }
    }
    expect(DEMO_REQUEST.changes).toHaveLength(3);
    expect(DEMO_REQUEST.title.length).toBeGreaterThan(0);
    expect(DEMO_REQUEST.message.length).toBeGreaterThan(0);
    expect(DEMO_SENT_BACK.note.length).toBeGreaterThan(0);
    // Unanswered questions wait for an agent too.
    expect(DEMO_QUESTIONS.filter((q) => q.found.length === 0).length).toBeGreaterThanOrEqual(2);
  });

  test("no credential-shaped text", () => {
    const texts = [
      ...DEMO_CONCEPTS.flatMap((c) => [c.title, c.description, linked(c.body), ...c.tags]),
      ...DEMO_SOURCES.flatMap((s) => [s.title, s.text]),
      ...DEMO_PROPOSALS.flatMap((p) => [p.reason, p.draft?.body ?? ""]),
      DEMO_CHANGE.body,
      JSON.stringify(DEMO_REQUEST),
      JSON.stringify(DEMO_HISTORY),
    ];
    for (const t of texts) expect(findSecret(t), t.slice(0, 60)).toBeNull();
  });
});
