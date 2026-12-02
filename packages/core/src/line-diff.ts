/**
 * A line diff, for a change request's body (the dashboard's change page)
 * and a revision's (history.ts):
 * the longest common subsequence of lines, after the lines both sides
 * share at the start and the end. Bodies are at most 16 KB, so the table
 * stays small. Pure, no dependency.
 */

/** A run of a changed line's words: kept, or only on its side (removed or added). */
export type DiffWord = { op: "same" | "add" | "remove"; text: string };

/**
 * One line of a diff. `words`, when asked for (`lineDiff`'s `words`): on a
 * removed line paired with an added one, the runs of words each kept or
 * changed, so a page can highlight what changed inside the line.
 */
export type DiffLine = { op: "same" | "add" | "remove"; text: string; words?: DiffWord[] };

/** Past this many characters a line is shown whole, without word marks. */
export const WORD_DIFF_MAX = 2_000;

/** A line's tokens: runs of word characters, runs of spaces, and each other character. */
const tokens = (s: string) => s.match(/\w+|\s+|[^\w\s]/gu) ?? [];

/**
 * Two versions of a line, word by word: one side's runs (`same` and
 * `remove` for `before`, `same` and `add` for `after`). The longest common
 * subsequence of tokens; adjacent runs of one op are joined. Pure.
 */
export function wordDiff(before: string, after: string): { before: DiffWord[]; after: DiffWord[] } {
  const a = tokens(before);
  const b = tokens(after);
  const n = a.length;
  const m = b.length;
  const lcs: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    const row = lcs[i] as Uint32Array;
    const next = lcs[i + 1] as Uint32Array;
    for (let j = m - 1; j >= 0; j--) {
      row[j] =
        a[i] === b[j]
          ? (next[j + 1] as number) + 1
          : Math.max(next[j] as number, row[j + 1] as number);
    }
  }
  const left: DiffWord[] = [];
  const right: DiffWord[] = [];
  const push = (side: DiffWord[], op: DiffWord["op"], text: string) => {
    const last = side[side.length - 1];
    if (last && last.op === op) last.text += text;
    else side.push({ op, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push(left, "same", a[i] as string);
      push(right, "same", b[j] as string);
      i++;
      j++;
    } else if ((lcs[i + 1]?.[j] ?? 0) >= (lcs[i]?.[j + 1] ?? 0)) {
      push(left, "remove", a[i++] as string);
    } else {
      push(right, "add", b[j++] as string);
    }
  }
  while (i < n) push(left, "remove", a[i++] as string);
  while (j < m) push(right, "add", b[j++] as string);
  return { before: left, after: right };
}

/**
 * Word marks on a diff: each run of removed lines followed by added ones is
 * paired line by line, and each pair gets its `words`. Lines left unpaired,
 * or longer than WORD_DIFF_MAX, stay whole. Pure.
 */
function markWords(lines: DiffLine[]): DiffLine[] {
  const out = lines.map((l) => ({ ...l }));
  let k = 0;
  while (k < out.length) {
    if (out[k]?.op !== "remove") {
      k++;
      continue;
    }
    const removed: DiffLine[] = [];
    while (out[k]?.op === "remove") removed.push(out[k++] as DiffLine);
    const added: DiffLine[] = [];
    while (out[k]?.op === "add") added.push(out[k++] as DiffLine);
    for (let p = 0; p < Math.min(removed.length, added.length); p++) {
      const r = removed[p] as DiffLine;
      const a = added[p] as DiffLine;
      if (r.text.length > WORD_DIFF_MAX || a.text.length > WORD_DIFF_MAX) continue;
      const w = wordDiff(r.text, a.text);
      r.words = w.before;
      a.words = w.after;
    }
  }
  return out;
}

const splitLines = (s: string) => (s === "" ? [] : s.replace(/\r\n/g, "\n").split("\n"));

/**
 * The lines of `before` and `after`, kept, removed, and added, in order.
 * With `words`, a changed line also carries its words kept and changed.
 */
export function lineDiff(
  before: string,
  after: string,
  opts: { words?: boolean } = {},
): DiffLine[] {
  const a = splitLines(before);
  const b = splitLines(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const n = midA.length;
  const m = midB.length;
  // lcs[i][j]: the longest common subsequence of midA[i..] and midB[j..].
  const lcs: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    const row = lcs[i] as Uint32Array;
    const next = lcs[i + 1] as Uint32Array;
    for (let j = m - 1; j >= 0; j--) {
      row[j] =
        midA[i] === midB[j]
          ? (next[j + 1] as number) + 1
          : Math.max(next[j] as number, row[j + 1] as number);
    }
  }
  const out: DiffLine[] = a.slice(0, start).map((text) => ({ op: "same", text }));
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (midA[i] === midB[j]) {
      out.push({ op: "same", text: midA[i] as string });
      i++;
      j++;
    } else if ((lcs[i + 1]?.[j] ?? 0) >= (lcs[i]?.[j + 1] ?? 0)) {
      out.push({ op: "remove", text: midA[i] as string });
      i++;
    } else {
      out.push({ op: "add", text: midB[j] as string });
      j++;
    }
  }
  while (i < n) out.push({ op: "remove", text: midA[i++] as string });
  while (j < m) out.push({ op: "add", text: midB[j++] as string });
  for (const text of a.slice(endA)) out.push({ op: "same", text });
  return opts.words ? markWords(out) : out;
}
