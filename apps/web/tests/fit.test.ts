/**
 * The explorer's list fits its window (src/lib/fit.ts): where each page
 * starts when folders' rows are taller than files', and the page a resize
 * lands on.
 */

import { describe, expect, test } from "vitest";
import {
  DEFAULT_ROWS,
  FOOT_ROOM,
  MAX_ROWS,
  MIN_ROWS,
  PAGER_ROOM,
  pageOfRow,
  pageStarts,
  pagesAround,
  ROW,
  roomFor,
  TALL,
} from "../src/lib/fit";

describe("the rows that fit", () => {
  test("the room is the window under the first row, less the page numbers and the foot", () => {
    expect(roomFor(1080, 300)).toBe(1080 - 300 - PAGER_ROOM - FOOT_ROOM);
    expect(roomFor(400, 500)).toBe(0);
  });

  test("before the window is measured, a page is the default", () => {
    expect(pageStarts(null, 25)).toEqual([0, DEFAULT_ROWS, 2 * DEFAULT_ROWS]);
    expect(pageStarts(null, 0)).toEqual([0]);
  });

  test("as many whole file rows as the room holds", () => {
    expect(pageStarts(ROW * 10, 25)).toEqual([0, 10, 20]);
    expect(pageStarts(ROW * 10 + ROW - 1, 25)).toEqual([0, 10, 20]);
    expect(pageStarts(ROW * 30, 25)).toEqual([0]);
  });

  test("folders come first and take more room each", () => {
    // 4 folders and 6 files fill 4 × TALL + 6 × ROW exactly; the next file starts page 2.
    const room = 4 * TALL + 6 * ROW;
    expect(pageStarts(room, 25, 4)).toEqual([0, 10, 10 + Math.floor(room / ROW)]);
    // All folders: fewer fit.
    expect(pageStarts(TALL * 8, 20, 20)).toEqual([0, 8, 16]);
  });

  test("never fewer than the minimum, nor more than the maximum", () => {
    expect(pageStarts(0, 12)).toEqual([0, MIN_ROWS, 2 * MIN_ROWS]);
    expect(pageStarts(1_000_000, MAX_ROWS + 1)).toEqual([0, MAX_ROWS]);
  });

  test("a resize keeps the row that led the page in view", () => {
    expect(pageOfRow(0, [0, 10, 20])).toBe(1);
    expect(pageOfRow(10, [0, 10, 20])).toBe(2);
    expect(pageOfRow(19, [0, 10, 20])).toBe(2);
    expect(pageOfRow(20, [0, 8, 16, 24])).toBe(3);
  });

  test("page numbers: the first, the last, and those around the current", () => {
    expect(pagesAround(1, 3)).toEqual([1, 2, 3]);
    expect(pagesAround(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
  });
});
