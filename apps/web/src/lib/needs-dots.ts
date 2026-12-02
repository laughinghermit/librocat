/**
 * The green dot, one source for both sides: what waits for the person on
 * each concept and beneath each folder (convex/folders.ts needsByFolder,
 * sent as the tree's `marks`), read by the tree's rows and the pane's
 * rows alike, so the two can't disagree. Pure.
 */

import { UNFILED } from "./explorer";

/** What the tree read: the concepts something waits on, and how many items beneath each folder. */
export type Marks = {
  concepts: readonly string[];
  folders: readonly (readonly [string, number])[];
};

/** Marks made quick to ask: by concept, by folder path, and the Unfiled folder's own. */
export type Dots = {
  concepts: ReadonlySet<string>;
  folders: ReadonlyMap<string, number>;
  unfiled: number;
};

export function dotsFrom(marks: Marks): Dots {
  return {
    concepts: new Set(marks.concepts),
    folders: new Map(marks.folders),
    // Unfiled's dot: the concepts in no folder that something waits on.
    unfiled: marks.concepts.filter((id) => !id.includes("/")).length,
  };
}

/**
 * How many wait at a tree value: a folder (`concepts/<path>`, Concepts'
 * root `concepts`), Unfiled, or a concept (`concept:<id>`, 1 or 0).
 * Anything else, 0.
 */
export function waitingAt(dots: Dots, value: string): number {
  if (value === UNFILED) return dots.unfiled;
  if (value === "concepts") {
    let n = dots.unfiled > 0 ? 1 : 0;
    for (const [path, count] of dots.folders) if (!path.includes("/")) n += count;
    return n;
  }
  if (value.startsWith("concepts/")) return dots.folders.get(value.slice(9)) ?? 0;
  if (value.startsWith("concept:")) return dots.concepts.has(value.slice(8)) ? 1 : 0;
  return 0;
}

/** The tree value of a folder's path ("" is Concepts' root). */
export const folderDot = (path: string) => (path ? `concepts/${path}` : "concepts");
/** The tree value of a concept. */
export const conceptDot = (id: string) => `concept:${id}`;

/** Rows with something waiting first, each group in the order it came. Pure. */
export function waitingFirst<T>(rows: readonly T[], waits: (r: T) => number): T[] {
  return [...rows.filter((r) => waits(r) > 0), ...rows.filter((r) => waits(r) <= 0)];
}
