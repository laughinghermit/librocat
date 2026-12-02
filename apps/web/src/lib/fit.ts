/**
 * How many rows of the explorer's list fit the window, pure (paged.tsx
 * measures and asks): a list shows one screen of rows with its page
 * numbers on the window's last line, so the screen doesn't scroll
 * (docs/design.md, "The list fits the window").
 */

/**
 * A file's row and a folder's (two lines), in px: the grid's two heights
 * (ui/grid.tsx). A file's row is 44 on a phone and 40 past it: the taller
 * one is counted, so a page never holds a row too many.
 */
export const ROW = 44;
export const TALL = 56;

/** Rows a page holds before the window is measured (the server's render), and on any screen at least `MIN_ROWS`. */
export const DEFAULT_ROWS = 10;
export const MIN_ROWS = 5;
/** No screen shows more. */
export const MAX_ROWS = 50;

/** The page numbers' line with the gap over it, and the space under it, in px. */
export const PAGER_ROOM = 52;
export const FOOT_ROOM = 16;

/**
 * The room a list's rows have, in px: from the first row's top (`top`, in
 * the window) to the window's foot, less the pager's line and the foot.
 */
export const roomFor = (viewport: number, top: number) =>
  Math.max(0, Math.floor(viewport - top - PAGER_ROOM - FOOT_ROOM));

/**
 * Where each page starts: a list of `total` rows whose first `tall` are
 * folders (TALL) and the rest files (ROW), cut into pages that fit `room`.
 * A page never holds fewer than MIN_ROWS (a short window scrolls a
 * little) nor more than MAX_ROWS; before the window is measured (`room`
 * null) a page is DEFAULT_ROWS. Always at least one page, starting at 0.
 */
export function pageStarts(room: number | null, total: number, tall = 0): number[] {
  const starts = [0];
  if (room === null || !Number.isFinite(room)) {
    for (let i = DEFAULT_ROWS; i < total; i += DEFAULT_ROWS) starts.push(i);
    return starts;
  }
  let used = 0;
  let rows = 0;
  for (let i = 0; i < total; i++) {
    const h = i < tall ? TALL : ROW;
    if (rows >= MAX_ROWS || (rows >= MIN_ROWS && used + h > room)) {
      starts.push(i);
      used = 0;
      rows = 0;
    }
    used += h;
    rows += 1;
  }
  return starts;
}

/** The page (from 1) that holds row `row`, given where pages start. */
export function pageOfRow(row: number, starts: number[]): number {
  let page = 1;
  for (let i = 0; i < starts.length; i++) if ((starts[i] as number) <= row) page = i + 1;
  return page;
}

/** The pages to number: the first, the last, and the ones around `page`; null is a gap. Pure. */
export function pagesAround(page: number, count: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let p = 1; p <= count; p++) {
    if (p === 1 || p === count || Math.abs(p - page) <= 1) out.push(p);
    else if (out.at(-1) !== null) out.push(null);
  }
  return out;
}
