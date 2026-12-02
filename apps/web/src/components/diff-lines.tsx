import type { DiffLine } from "@librocat/core/line-diff";
import { foldSame, type MarkedLine, markCode, type SplitRow, splitRows } from "@/lib/diff-rows";

const unchanged = (n: number) => (n === 1 ? "1 unchanged line" : `${n} unchanged lines`);

/** A line's text, the words that changed inside it a shade stronger when the diff has them. */
function Words({ l }: { l: DiffLine }) {
  if (!l.words) return l.text || " ";
  return l.words.map((w, k) =>
    w.op === "same" ? (
      w.text
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: a line's runs have no ids
      <span key={k} className={w.op === "add" ? "bg-primary/20" : "bg-destructive/20"}>
        {w.text}
      </span>
    ),
  );
}

/** A quiet mark before a line: − removed, + added. */
function Gutter({ op }: { op: DiffLine["op"] | null }) {
  return (
    <span aria-hidden="true" className="w-4 shrink-0 text-muted-foreground/70 select-none">
      {op === "add" ? "+" : op === "remove" ? "−" : ""}
    </span>
  );
}

/**
 * A body's line diff in one column (a concept's History, its panel's
 * Proposed, and a change request below `xl`): lines removed struck
 * through on a pale red and marked −, lines added on a pale green and
 * marked +, the words that changed inside a line a shade stronger. Prose
 * in the page's face; a line in a fenced block keeps the fixed-width one.
 * With `context`, only that many unchanged lines show around each change;
 * the rest fold into "N unchanged lines" (a press shows them). `bare`: no
 * frame of its own (inside a change's block).
 */
export function DiffLines({
  lines,
  context,
  bare = false,
}: {
  lines: DiffLine[];
  context?: number;
  bare?: boolean;
}) {
  const marked = markCode(lines);
  const shown = context === undefined ? marked : foldSame(marked, (l) => l.op === "same", context);
  const row = (l: MarkedLine, i: number) => (
    <div
      key={i}
      data-op={l.op}
      className={`flex gap-1 px-4 py-px ${l.code ? "font-mono" : ""} ${
        l.op === "add"
          ? "bg-primary/10"
          : l.op === "remove"
            ? "bg-destructive/10 text-muted-foreground line-through"
            : ""
      }`}
    >
      <Gutter op={l.op} />
      <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">
        <Words l={l} />
      </span>
    </div>
  );
  return (
    <div
      data-slot="diff"
      className={`py-3 text-sm leading-relaxed ${bare ? "" : "rounded-xl ring-1 ring-foreground/10"}`}
    >
      {shown.map((l, i) =>
        "fold" in l ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: a diff's lines have no ids
          <details key={i} className="group">
            <summary className="cursor-pointer list-none px-4 py-1 pl-9 text-muted-foreground group-open:hidden">
              {unchanged(l.fold.length)}
            </summary>
            {l.fold.map(row)}
          </details>
        ) : (
          row(l, i)
        ),
      )}
    </div>
  );
}

/** One side of a side-by-side row: its line, or the faint tint of nothing opposite a change. */
function Side({ l, edge }: { l: MarkedLine | null; edge?: boolean }) {
  return (
    <div
      data-op={l?.op ?? "none"}
      className={`flex min-w-0 gap-1 px-4 py-px ${edge ? "border-l" : ""} ${l?.code ? "font-mono" : ""} ${
        !l
          ? "bg-muted/50"
          : l.op === "add"
            ? "bg-primary/10"
            : l.op === "remove"
              ? "bg-destructive/10"
              : ""
      }`}
    >
      <Gutter op={l?.op ?? null} />
      <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">{l && <Words l={l} />}</span>
    </div>
  );
}

/**
 * A body's line diff side by side (a change request from `xl` up): the
 * current text left, removals on a pale red; the proposed text right,
 * additions on a pale green; a changed line opposite its replacement, and
 * a faint tint where one side has nothing. Long lines wrap in their
 * column. Unchanged runs past `context` fold into one line across both
 * columns; a press shows them.
 */
export function DiffSplit({ lines, context }: { lines: DiffLine[]; context: number }) {
  const rows = foldSame(
    splitRows(lines),
    (r: SplitRow) => r.left?.op === "same" && r.right?.op === "same",
    context,
  );
  const row = (r: SplitRow, i: number) => (
    <div key={i} className="grid grid-cols-2">
      <Side l={r.left} />
      <Side l={r.right} edge />
    </div>
  );
  return (
    <div data-slot="diff-split" className="py-3 text-sm leading-relaxed">
      {rows.map((r, i) =>
        "fold" in r ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: a diff's rows have no ids
          <details key={i} className="group">
            <summary className="cursor-pointer list-none px-4 py-1 text-center text-muted-foreground group-open:hidden">
              {unchanged(r.fold.length)}
            </summary>
            {r.fold.map(row)}
          </details>
        ) : (
          row(r, i)
        ),
      )}
    </div>
  );
}
