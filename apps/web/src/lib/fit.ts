/**
 * How many rows of a list fit the pane, pure (paged.tsx measures and
 * asks): every list in the dashboard shows one screen of rows with its
 * page numbers on their own row at the pane's foot, so a list screen
 * never scrolls (docs/design.md, "Every list pages to the window").
 */

/**
 * A row's height in px, before the rows on screen are measured (paged.tsx
 * measures the tallest of each kind it drew): a file's row and a
 * heading's (ui/grid.tsx, 44px; 48px on a phone, `PHONE_ROW`), and a
 * folder's two lines (`TALL`).
 */
export const ROW = 44;
export const PHONE_ROW = 48;
export const TALL = 60;

/** A row's heights: a one-line row (a heading counts as one) and a folder's two lines. */
export type Heights = { row: number; tall: number };

/** Rows a page holds before the pane is measured (the server's render). */
export const DEFAULT_ROWS = 10;
/** No page holds fewer: a pane too short for three scrolls rather than break. */
export const MIN_ROWS = 3;
/** No screen shows more. */
export const MAX_ROWS = 50;

/** The page numbers' own row (56px, `h-14`), and the pane's padding under it, in px. */
export const PAGER_ROOM = 56;
export const FOOT_ROOM = 16;

/**
 * The room a list's rows have, in px: from the first row's top (`top`) to
 * the pane's foot (`bottom`), less the pager's row and the foot.
 */
export const roomFor = (bottom: number, top: number) =>
  Math.max(0, Math.floor(bottom - top - PAGER_ROOM - FOOT_ROOM));

/**
 * Where each page starts: a list of `total` rows whose first `tall` are
 * folders (two lines) and the rest one line each, cut into pages that fit
 * `room`. `headings` (History's dates) are rows too, but a heading never
 * ends a page: the page breaks before it, so it leads the next one over
 * its rows. A page never holds fewer than MIN_ROWS (a short pane scrolls
 * a little) nor more than MAX_ROWS; before the pane is measured (`room`
 * null) a page is DEFAULT_ROWS. Always at least one page, starting at 0.
 */
export function pageStarts(
  room: number | null,
  total: number,
  tall = 0,
  {
    headings,
    heights = { row: ROW, tall: TALL },
  }: { headings?: ReadonlySet<number>; heights?: Heights } = {},
): number[] {
  const measured = room !== null && Number.isFinite(room);
  const space = measured ? room : Number.POSITIVE_INFINITY;
  const most = measured ? MAX_ROWS : DEFAULT_ROWS;
  const least = measured ? MIN_ROWS : DEFAULT_ROWS;
  const height = (i: number) => (i < tall ? heights.tall : heights.row);
  const starts = [0];
  let start = 0;
  let used = 0;
  let rows = 0;
  for (let i = 0; i < total; i++) {
    const h = height(i);
    if (rows >= most || (rows >= least && used + h > space)) {
      // A heading never ends a page: it moves to the next, over its rows.
      const cut = headings?.has(i - 1) && i - 1 > start ? i - 1 : i;
      starts.push(cut);
      start = cut;
      used = 0;
      rows = 0;
      for (let j = cut; j < i; j++) {
        used += height(j);
        rows += 1;
      }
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

/**
 * The page to show when the pages change size (the pane was resized): the
 * one that holds the row that led page `page` before, so it stays in view.
 */
export const pageKeeping = (page: number, was: number[], now: number[]) =>
  pageOfRow(was[Math.min(Math.max(1, page), was.length) - 1] ?? 0, now);

/** The pages to number: the first, the last, and the ones around `page`; null is a gap. Pure. */
export function pagesAround(page: number, count: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let p = 1; p <= count; p++) {
    if (p === 1 || p === count || Math.abs(p - page) <= 1) out.push(p);
    else if (out.at(-1) !== null) out.push(null);
  }
  return out;
}

/**
 * What a key does to a list's page, while focus is in the list: Left and
 * PageUp go back one, Right and PageDown on one; anything else, null.
 */
export function pageKey(key: string): -1 | 1 | null {
  if (key === "ArrowLeft" || key === "PageUp") return -1;
  if (key === "ArrowRight" || key === "PageDown") return 1;
  return null;
}
