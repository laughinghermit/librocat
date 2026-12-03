/**
 * One green dot on both sides (src/lib/needs-dots.ts): for the demo
 * library (convex/demo.ts), at every folder, the rows the tree dots are
 * the rows the pane dots, and the dots lead from the root down to every
 * concept something waits on.
 */

import { THESAURUS_ID } from "@librocat/core/library";
import { describe, expect, test } from "vitest";
import { DEMO_CONCEPTS, DEMO_PROPOSALS, DEMO_REQUEST } from "../convex/demo";
import { inOrder, waitingIn } from "../convex/explorer";
import { dirOf, needsByFolder } from "../convex/folders";
import { routeOf } from "../convex/routing";
import { UNFILED } from "../src/lib/explorer";
import { conceptDot, dotsFrom, folderDot, waitingAt } from "../src/lib/needs-dots";
import { folderKids } from "../src/lib/tree-nodes";

// The demo's open shelf as the tree's call reads it: the proposals, and the request's edits.
const shelf = [
  ...DEMO_PROPOSALS.map((p) => ({ kind: p.kind, subject: p.subject, route: routeOf(p) })),
  ...DEMO_REQUEST.changes
    .filter((c) => c.kind === "edit")
    .map((c) => ({ kind: "edit", subject: (c as { id: string }).id, route: "person" })),
];
const needs = needsByFolder(shelf);
const marks = { concepts: [...needs.concepts], folders: [...needs.folders.entries()] };
const dots = dotsFrom(marks);

const ids = DEMO_CONCEPTS.map((c) => c.id).filter((id) => id !== THESAURUS_ID);
const paths = new Set<string>([""]);
for (const id of ids) {
  const parts = dirOf(id).split("/").filter(Boolean);
  for (let i = 1; i <= parts.length; i++) paths.add(parts.slice(0, i).join("/"));
}
const childFolders = (path: string) => [...paths].filter((p) => p && dirOf(p) === path).sort();
const filesIn = (path: string) => ids.filter((id) => dirOf(id) === path);

/** The tree's dotted rows in a folder: its nodes, as the tree's rows ask (explorer.tsx needsOf). */
function treeDotted(path: string, unfiledList = false): Set<string> {
  const folders = childFolders(path).map((p) => ({
    path: p,
    name: p.slice(p.lastIndexOf("/") + 1),
    count: 0,
    total: 1,
    needs: 0,
  }));
  const files = filesIn(path).map((id) => ({ id, title: id, needs: false }));
  const kids = folderKids(path, folders, files, files.length);
  const nodes = unfiledList
    ? (kids[UNFILED]?.nodes ?? [])
    : path
      ? (kids[`concepts/${path}`]?.nodes ?? [])
      : (kids.concepts?.nodes ?? []);
  return new Set(nodes.filter((n) => waitingAt(dots, n.value) > 0).map((n) => n.value));
}

/** The pane's dotted rows in a folder: its folder rows and concept rows, as folder-pane.tsx asks. */
function paneDotted(path: string, unfiledList = false): Set<string> {
  // Concepts' root lists folders and Unfiled; Unfiled lists the root's own concepts.
  const folders = unfiledList
    ? []
    : childFolders(path).filter((p) => waitingAt(dots, folderDot(p)) > 0);
  const files =
    path || unfiledList ? filesIn(path).filter((id) => waitingAt(dots, conceptDot(id)) > 0) : [];
  const out = new Set([...folders.map(folderDot), ...files.map(conceptDot)]);
  if (!path && !unfiledList && waitingAt(dots, UNFILED) > 0) out.add(UNFILED);
  return out;
}

describe("the green dot, the same on both sides", () => {
  test("the demo has something waiting deep in its folders", () => {
    expect(needs.concepts.size).toBeGreaterThan(3);
    expect([...needs.concepts].some((id) => id.split("/").length >= 3)).toBe(true);
  });

  test("at every folder, the tree's dotted rows are the pane's", () => {
    for (const path of paths) {
      expect([...treeDotted(path)].sort(), path || "(root)").toEqual([...paneDotted(path)].sort());
    }
    expect([...treeDotted("", true)].sort()).toEqual([...paneDotted("", true)].sort());
  });

  test("the dots lead from the root down to every waiting concept", () => {
    for (const id of needs.concepts) {
      if (!ids.includes(id)) continue;
      const parts = dirOf(id).split("/").filter(Boolean);
      for (let i = 1; i <= parts.length; i++)
        expect(waitingAt(dots, folderDot(parts.slice(0, i).join("/")))).toBeGreaterThan(0);
      expect(waitingAt(dots, conceptDot(id))).toBe(1);
    }
  });

  test("the server's waiting-first page: the folder's own waiting concepts, in the list's order", () => {
    const folder = dirOf([...needs.concepts][0] as string);
    expect(waitingIn(folder, needs.concepts).every((id) => dirOf(id) === folder)).toBe(true);
    const docs = [
      { cid: "b", updatedAt: 2, _creationTime: 0 },
      { cid: "a", updatedAt: 3, _creationTime: 0 },
      { cid: "c", updatedAt: 1, _creationTime: 0 },
    ];
    expect(inOrder(docs, "newest").map((d) => d.cid)).toEqual(["a", "b", "c"]);
    expect(inOrder(docs, "oldest").map((d) => d.cid)).toEqual(["c", "b", "a"]);
    expect(inOrder(docs, "name").map((d) => d.cid)).toEqual(["a", "b", "c"]);
    const named = [
      { cid: "x/n10", title: "Note 10", _creationTime: 0 },
      { cid: "x/n2", title: "note 2", _creationTime: 0 },
      { cid: "x/e", title: "Éclair", _creationTime: 0 },
      { cid: "x/untitled", _creationTime: 0 },
    ];
    expect(inOrder(named, "title").map((d) => d.cid)).toEqual([
      "x/e",
      "x/n2",
      "x/n10",
      "x/untitled",
    ]);
    expect(inOrder(named, "title-desc").map((d) => d.cid)).toEqual([
      "x/untitled",
      "x/n10",
      "x/n2",
      "x/e",
    ]);
  });
});
