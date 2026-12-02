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
  PHONE_ROW,
  pageKeeping,
  pageKey,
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
    expect(MIN_ROWS).toBe(3);
    expect(pageStarts(0, 7)).toEqual([0, MIN_ROWS, 2 * MIN_ROWS]);
    expect(pageStarts(1_000_000, MAX_ROWS + 1)).toEqual([0, MAX_ROWS]);
  });

  test("a resize keeps the row that led the page in view", () => {
    expect(pageOfRow(0, [0, 10, 20])).toBe(1);
    expect(pageOfRow(10, [0, 10, 20])).toBe(2);
    expect(pageOfRow(19, [0, 10, 20])).toBe(2);
    expect(pageOfRow(20, [0, 8, 16, 24])).toBe(3);
  });

  test("a resize keeps the first row of the page in view", () => {
    const tall = pageStarts(ROW * 10, 40); // 10 a page
    const short = pageStarts(ROW * 4, 40); // 4 a page
    expect(pageKeeping(3, tall, short)).toBe(6); // row 20 leads page 3, then page 6
    expect(pageKeeping(6, short, tall)).toBe(3); // row 20 again
    expect(pageKeeping(2, short, tall)).toBe(1); // row 4 is on the first tall page
    expect(pageKeeping(99, tall, short)).toBe(pageOfRow(30, short)); // past the end: the last page's first row
  });

  test("a date heading counts as a row, and never ends a page", () => {
    // Headings at 0 and 4: rows 1-3 and 5-9 under them. Four a page would end page 1
    // on the heading at 4 (rows 0-3, then 4); it moves to lead page 2.
    const headings = new Set([0, 4]);
    expect(pageStarts(ROW * 4, 10, 0, { headings })).toEqual([0, 4, 8]);
    expect(pageStarts(ROW * 5, 10, 0, { headings })).toEqual([0, 4, 9]);
    // A heading that would be a page's last line leads the next page instead.
    expect(pageStarts(ROW * 5, 12, 0, { headings: new Set([0, 5]) })).toEqual([0, 5, 10]);
    const starts = pageStarts(ROW * 5, 30, 0, { headings: new Set([0, 4, 9, 13, 20]) });
    for (let p = 1; p < starts.length; p++) {
      const last = (starts[p] as number) - 1;
      expect([0, 4, 9, 13, 20].includes(last)).toBe(false);
    }
    // The same before the pane is measured.
    expect(pageStarts(null, 20, 0, { headings: new Set([0, 9]) })).toEqual([0, 9, 19]);
  });

  test("a phone's taller rows: fewer a page", () => {
    const room = PHONE_ROW * 11; // 528px: 11 phone rows, 12 of 44px
    expect(pageStarts(room, 24, 0, { heights: { row: PHONE_ROW, tall: TALL } })).toEqual([
      0, 11, 22,
    ]);
    expect(pageStarts(room, 24)).toEqual([0, 12]);
  });

  test("Left and PageUp page back, Right and PageDown on", () => {
    expect(pageKey("ArrowLeft")).toBe(-1);
    expect(pageKey("PageUp")).toBe(-1);
    expect(pageKey("ArrowRight")).toBe(1);
    expect(pageKey("PageDown")).toBe(1);
    expect(pageKey("ArrowDown")).toBeNull();
  });

  test("page numbers: the first, the last, and those around the current", () => {
    expect(pagesAround(1, 3)).toEqual([1, 2, 3]);
    expect(pagesAround(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
  });
});
