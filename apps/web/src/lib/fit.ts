/**
 * How many rows of a list fit the window, pure (paged.tsx measures and
 * asks): a Library list shows one screen of rows with its page numbers on
 * the window's last line, so the page doesn't scroll (docs/design.md).
 */

/** Rows a page holds before the window is measured (the server's render), and on any screen at least `MIN_ROWS`. */
export const DEFAULT_ROWS = 10;
export const MIN_ROWS = 5;
/** No screen shows more: a read brings 100 rows. */
export const MAX_ROWS = 50;

/**
 * The page numbers' line and the gap over it, and the page's foot under it,
 * in px: a page with a fitted list ends 24px under its page numbers (the
 * shell's `has-data-fit:pb-6`, dashboard/layout.tsx).
 */
export const PAGER_ROOM = 48;
export const FOOT_ROOM = 24;

/**
 * The room a list has, in px: from its top (`top`, in the page, so
 * scrolling doesn't change it) to the window's foot, less the pager's line
 * and the page's foot.
 */
export const roomFor = (viewport: number, top: number) =>
  Math.max(0, Math.floor(viewport - top - PAGER_ROOM - FOOT_ROOM));

/** The rows of height `row` that fit `room`: never fewer than MIN_ROWS, so a short window scrolls a little. */
export function rowsThatFit(room: number, row: number): number {
  if (!(row > 0) || !Number.isFinite(room)) return DEFAULT_ROWS;
  return Math.min(MAX_ROWS, Math.max(MIN_ROWS, Math.floor(room / row)));
}

/** A day heading's line with the space under it, and the space between two days' rows, in px. */
export const HEADING_ROOM = 28;
export const HEADING_GAP = 32;

/**
 * Whether a page's rows can sit under their day headings without costing a
 * row: `groups` headings over `rows` rows of height `row` still fit `room`.
 * Before the window is measured (`room` unknown) a short list is taken to.
 */
export function headingsFit(
  room: number | null,
  row: number | null,
  rows: number,
  groups: number,
): boolean {
  if (room === null || row === null) return true;
  return rows * row + groups * HEADING_ROOM + Math.max(0, groups - 1) * HEADING_GAP <= room;
}

/** The page that still shows row `first` when a page holds `perPage`. */
export const pageOfRow = (first: number, perPage: number) => Math.floor(first / perPage) + 1;

/** The middle of a few heights: a list's usual row, whatever one long title does. */
export function usual(heights: number[]): number {
  const sorted = heights.filter((h) => h > 0).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}
