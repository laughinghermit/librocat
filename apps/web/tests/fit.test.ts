/**
 * A Library list fits its window (src/lib/fit.ts): how many rows a page
 * holds, when day headings cost nothing, and the page a resize lands on.
 * And the shelves' names and addresses (src/lib/shelves.ts).
 */

import { describe, expect, test } from "vitest";
import {
  DEFAULT_ROWS,
  FOOT_ROOM,
  headingsFit,
  MAX_ROWS,
  MIN_ROWS,
  PAGER_ROOM,
  pageOfRow,
  roomFor,
  rowsThatFit,
  usual,
} from "../src/lib/fit";
import { conceptCount, shelfHref, shelfName, shelfOf, shelfParam } from "../src/lib/shelves";

describe("the rows that fit", () => {
  test("the room is the window under the list's top, less the page numbers and the foot", () => {
    expect(roomFor(1080, 300)).toBe(1080 - 300 - PAGER_ROOM - FOOT_ROOM);
    expect(roomFor(400, 500)).toBe(0);
  });
  test("as many whole rows as the room holds", () => {
    expect(rowsThatFit(708, 69)).toBe(10);
    expect(rowsThatFit(689, 69)).toBe(9);
    expect(rowsThatFit(690, 69)).toBe(10);
  });
  test("never fewer than five, however short the window; never more than a read's page", () => {
    expect(rowsThatFit(120, 69)).toBe(MIN_ROWS);
    expect(rowsThatFit(0, 69)).toBe(MIN_ROWS);
    expect(rowsThatFit(100_000, 45)).toBe(MAX_ROWS);
  });
  test("unmeasured, the server's page", () => {
    expect(rowsThatFit(700, 0)).toBe(DEFAULT_ROWS);
    expect(rowsThatFit(Number.NaN, 69)).toBe(DEFAULT_ROWS);
  });
  test("a list's usual row is its middle height, whatever one long title does", () => {
    expect(usual([69, 69, 93, 69, 69])).toBe(69);
    expect(usual([0, 45])).toBe(45);
    expect(usual([])).toBe(0);
  });
  test("a new size of page keeps the row that led the old one", () => {
    // Page 3 of ten a page starts at row 20: with eight a page that's page 3, with 25, page 1.
    expect(pageOfRow(20, 8)).toBe(3);
    expect(pageOfRow(20, 25)).toBe(1);
    expect(pageOfRow(0, 5)).toBe(1);
  });
});

describe("day headings", () => {
  test("stay while the rows and their headings fit the room", () => {
    // Four rows under one heading; then under three.
    expect(headingsFit(400, 69, 4, 1)).toBe(true);
    expect(headingsFit(400, 69, 4, 3)).toBe(false);
    expect(headingsFit(424, 69, 4, 3)).toBe(true);
  });
  test("before the window is measured, a short list is taken to fit", () => {
    expect(headingsFit(null, null, 4, 2)).toBe(true);
  });
});

describe("shelves", () => {
  test("a shelf is an id's part before its first slash; none is the unshelved bucket", () => {
    expect(shelfOf("deploys/blue-green")).toBe("deploys");
    expect(shelfOf("a/b/c")).toBe("a");
    expect(shelfOf("notes")).toBe("");
  });
  test("the unshelved bucket reads General, and has an address of its own", () => {
    expect(shelfName("deploys")).toBe("deploys");
    expect(shelfName("")).toBe("General");
    expect(shelfName(shelfParam(""))).toBe("General");
    expect(shelfHref("deploys")).toBe("/dashboard/concepts?shelf=deploys");
    expect(shelfHref("")).toBe("/dashboard/concepts?shelf=%2F");
    expect(shelfHref("q&a")).toBe("/dashboard/concepts?shelf=q%26a");
  });
  test("how many it holds, in words", () => {
    expect(conceptCount(1)).toBe("1 concept");
    expect(conceptCount(2140)).toBe("2,140 concepts");
  });
});
