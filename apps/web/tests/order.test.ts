/**
 * One alphabetical order, the same in the tree and the pane: for the demo
 * library (convex/demo.ts), every Concepts folder's folders and files as
 * the index pages them (by the stored `titleKey`) are as the one order of
 * names sorts them (@librocat/core/order), in memory too (a library not
 * yet built); the tree's children are the pane's rows; Files' kinds and
 * Needs you's kinds are A to Z.
 */

import { byName, titleKey } from "@librocat/core/order";
import { describe, expect, test } from "vitest";
import { DEMO_CONCEPTS, DEMO_SOURCES } from "../convex/demo";
import { kindsOf } from "../convex/explorer";
import { dirOf, filesInOrder, folderFromIds, foldersInOrder } from "../convex/folders";
import { AGENT_GROUP, NEED_GROUPS } from "../src/lib/explorer";
import { folderKids, needKinds } from "../src/lib/tree-nodes";

const docs = DEMO_CONCEPTS.map((c, i) => ({
  cid: c.id,
  title: c.title,
  dir: dirOf(c.id),
  titleKey: titleKey(c.title),
  _creationTime: i,
}));
const dirs = [...new Set(docs.map((d) => d.dir))];
const cp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** As Convex pages `by_workspace_dir_titleKey`: by the key's code points, then creation. */
const byIndex = (dir: string) =>
  docs
    .filter((d) => d.dir === dir)
    .sort((a, b) => cp(a.titleKey, b.titleKey) || a._creationTime - b._creationTime);

describe("the demo's Concepts, tree and pane", () => {
  test("every folder's files: the index's order is the one order of names", () => {
    expect(dirs.length).toBeGreaterThan(5);
    for (const dir of dirs) {
      const paged = byIndex(dir).map((d) => d.title);
      expect(paged, dir).toEqual(paged.toSorted(byName));
      expect(
        filesInOrder(byIndex(dir), "title").map((d) => d.title),
        dir,
      ).toEqual(paged);
    }
  });

  test("every folder's folders A to Z, built or not", () => {
    for (const dir of ["", ...dirs]) {
      const { folders } = folderFromIds(dir, docs, "title");
      const names = folders.map((f) => f.path.slice(f.path.lastIndexOf("/") + 1));
      expect(names, dir).toEqual(names.toSorted(byName));
      expect(foldersInOrder(folders.toReversed())).toEqual(folders);
    }
  });

  test("the tree's children are the pane's rows, in the pane's default order", () => {
    for (const dir of dirs.filter(Boolean)) {
      const { folders } = folderFromIds(dir, docs, "title");
      const files = byIndex(dir);
      const kids = folderKids(
        dir,
        folders.map((f) => ({
          path: f.path,
          name: f.path.split("/").pop() ?? "",
          count: f.count,
          total: f.total,
          needs: 0,
        })),
        files.map((d) => ({ id: d.cid, title: d.title, needs: false })),
        files.length,
      )[`concepts/${dir}`];
      // The pane: folders, then files, each A to Z (components/folder-pane.tsx); the tree its first 20.
      const pane = [
        ...folders.map((f) => `concepts/${f.path}`),
        ...files.map((d) => `concept:${d.cid}`),
      ];
      const tree = (kids?.nodes ?? []).map((n) => n.value);
      expect(tree, dir).toEqual(pane.slice(0, tree.length));
    }
  });
});

describe("the other roots' kinds", () => {
  test("Files' kinds A to Z by name", () => {
    const counts: Record<string, number> = {};
    for (const s of DEMO_SOURCES) counts[s.kind] = (counts[s.kind] ?? 0) + 1;
    const labels = kindsOf(counts).map((k) => k.label);
    expect(labels.length).toBe(4);
    expect(labels).toEqual(labels.toSorted(byName));
  });

  test("Needs you's kinds A to Z, the tree's as the list's", () => {
    const labels = [...NEED_GROUPS.map((g) => g.label), AGENT_GROUP.label];
    expect(labels).toEqual(labels.toSorted(byName));
    const groups = NEED_GROUPS.map((g) => ({ group: g.group, count: 1 }));
    expect(needKinds(groups, 1, true).nodes.map((n) => n.name)).toEqual(labels);
  });
});
