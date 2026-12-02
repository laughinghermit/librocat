/**
 * The tree's contract, a file explorer's (src/lib/tree-press.ts): the
 * name shows the row in the pane (a closed folder opens too), the chevron
 * opens or closes in the tree alone, the name of the row already shown
 * opens or closes it, and a modified press is the browser's.
 */

import { describe, expect, test } from "vitest";
import { type PressIn, pressOf, type RowKind } from "../src/lib/tree-press";

const base: PressIn = {
  kind: "folder",
  branch: true,
  open: false,
  selected: false,
  onChevron: false,
  modified: false,
};

// kind, branch, open, selected, on: chevron or name → goes, open after (as a set), stays marked.
const TABLE: [
  RowKind,
  boolean,
  boolean,
  boolean,
  "chevron" | "name",
  boolean,
  "open" | "close" | "keep",
][] = [
  // A row's name, the pane elsewhere: it always goes; a closed folder opens too.
  ["root", true, false, false, "name", true, "open"],
  ["root", true, true, false, "name", true, "keep"], // the regression: an open root, pane elsewhere
  ["folder", true, false, false, "name", true, "open"],
  ["folder", true, true, false, "name", true, "keep"], // an open folder, pane elsewhere: goes
  ["folder", false, false, false, "name", true, "keep"], // an empty folder (a kind, a period)
  ["file", false, false, false, "name", true, "keep"],
  ["more", false, false, false, "name", true, "keep"],
  // The chevron: the tree alone.
  ["root", true, false, false, "chevron", false, "open"],
  ["root", true, true, false, "chevron", false, "close"],
  ["folder", true, false, true, "chevron", false, "open"],
  ["folder", true, true, true, "chevron", false, "close"],
  ["folder", true, true, false, "chevron", false, "close"],
  // The name of the row the pane shows: it opens or closes, the pane stays.
  ["root", true, true, true, "name", false, "close"],
  ["root", true, false, true, "name", false, "open"],
  ["folder", true, true, true, "name", false, "close"],
  ["folder", true, false, true, "name", false, "open"],
  ["file", false, false, true, "name", false, "keep"],
];

describe("pressing a row of the tree", () => {
  test.each(TABLE)(
    "%s, branch %s, open %s, selected %s, on its %s: goes %s, %s",
    (kind, branch, open, selected, on, go, after) => {
      expect(
        pressOf({ kind, branch, open, selected, onChevron: on === "chevron", modified: false }),
      ).toEqual({
        go,
        open: after,
      });
    },
  );

  test("the only name press that doesn't go is on the row the pane shows", () => {
    for (const kind of ["root", "folder", "file", "more"] as const)
      for (const open of [false, true])
        expect(pressOf({ ...base, kind, open, selected: false }).go).toBe(true);
  });

  test("a modified press (a new tab) is the browser's, and the tree stays", () => {
    expect(pressOf({ ...base, open: true, modified: true })).toEqual({
      go: true,
      open: "keep",
      native: true,
    });
    expect(pressOf({ ...base, onChevron: true, modified: true }).native).toBe(true);
  });
});
