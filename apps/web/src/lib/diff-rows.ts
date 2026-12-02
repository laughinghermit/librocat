import type { DiffLine } from "@librocat/core/line-diff";

/** A diff's line with whether it's code (inside a fenced block): code keeps its fixed-width face. */
export type MarkedLine = DiffLine & { code: boolean };

/** A row of a side-by-side diff: the current text's line and the proposed one, either absent. */
export type SplitRow = { left: MarkedLine | null; right: MarkedLine | null };

/** A run of unchanged rows, folded. */
export type Fold<T> = { fold: T[] };

/**
 * Each line with whether it sits in a fenced code block, followed on its
 * own side: a removed line by the current text's fences, an added or kept
 * one by the proposed text's. Pure.
 */
export function markCode(lines: DiffLine[]): MarkedLine[] {
  let before = false;
  let after = false;
  return lines.map((l) => {
    const fence = l.text.trimStart().startsWith("```");
    const inBefore = before;
    const inAfter = after;
    if (fence && l.op !== "add") before = !before;
    if (fence && l.op !== "remove") after = !after;
    return { ...l, code: fence || (l.op === "remove" ? inBefore : inAfter) };
  });
}

/**
 * A line diff as rows of two sides: an unchanged line on both, and within
 * a run of changes the nth removed line opposite the nth added one, what's
 * left over opposite nothing. Pure.
 */
export function splitRows(lines: DiffLine[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let removed: MarkedLine[] = [];
  let added: MarkedLine[] = [];
  const flush = () => {
    for (let i = 0; i < Math.max(removed.length, added.length); i++) {
      rows.push({ left: removed[i] ?? null, right: added[i] ?? null });
    }
    removed = [];
    added = [];
  };
  for (const l of markCode(lines)) {
    if (l.op === "remove") removed.push(l);
    else if (l.op === "add") added.push(l);
    else {
      flush();
      rows.push({ left: l, right: l });
    }
  }
  flush();
  return rows;
}

/**
 * `items` with the unchanged ones further than `context` from a change
 * folded into runs; an unchanged run of one stays as it is. Pure.
 */
export function foldSame<T>(
  items: T[],
  same: (item: T) => boolean,
  context: number,
): (T | Fold<T>)[] {
  const near = items.map((x) => !same(x));
  const keep = items.map((_, i) =>
    near.slice(Math.max(0, i - context), i + context + 1).some(Boolean),
  );
  const out: (T | Fold<T>)[] = [];
  items.forEach((x, i) => {
    const last = out.at(-1);
    if (keep[i]) out.push(x);
    else if (last && typeof last === "object" && "fold" in last) last.fold.push(x);
    else out.push({ fold: [x] });
  });
  return out;
}
