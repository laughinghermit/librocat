/**
 * A line diff, for a change request's body (the dashboard's change page)
 * and a revision's (history.ts):
 * the longest common subsequence of lines, after the lines both sides
 * share at the start and the end. Bodies are at most 16 KB, so the table
 * stays small. Pure, no dependency.
 */

export type DiffLine = { op: "same" | "add" | "remove"; text: string };

const splitLines = (s: string) => (s === "" ? [] : s.replace(/\r\n/g, "\n").split("\n"));

export function lineDiff(before: string, after: string): DiffLine[] {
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
  return out;
}
