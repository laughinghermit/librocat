import type { DiffLine } from "@librocat/core/line-diff";

/** A run of unchanged lines, folded: how many there are. */
type Shown = DiffLine | { op: "fold"; count: number };

/** The lines around each change, `context` each side; longer unchanged runs fold into one line. */
function folded(lines: DiffLine[], context: number): Shown[] {
  const near = lines.map((l) => l.op !== "same");
  const keep = lines.map((_, i) =>
    near.slice(Math.max(0, i - context), i + context + 1).some(Boolean),
  );
  const out: Shown[] = [];
  lines.forEach((l, i) => {
    if (keep[i]) out.push(l);
    else {
      const last = out.at(-1);
      if (last?.op === "fold") last.count++;
      else out.push({ op: "fold", count: 1 });
    }
  });
  return out;
}

/**
 * A body's line diff in one framed box, the same everywhere (a change
 * request's page, a concept's History): lines removed struck through on a
 * pale red and marked −, lines added on a pale green and marked +, the
 * words that changed inside a line a shade stronger when the diff has them. With
 * `context`, only that many unchanged lines show around each change; the
 * rest fold into "N unchanged lines".
 */
export function DiffLines({ lines, context }: { lines: DiffLine[]; context?: number }) {
  const shown: Shown[] = context === undefined ? lines : folded(lines, context);
  return (
    <pre
      data-slot="diff"
      className="overflow-x-auto rounded-xl p-4 font-mono text-sm whitespace-pre-wrap ring-1 ring-foreground/10"
    >
      {shown.map((l, i) =>
        l.op === "fold" ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: a diff's lines have no ids
          <div key={i} className="font-sans text-muted-foreground">
            {l.count === 1 ? "1 unchanged line" : `${l.count} unchanged lines`}
          </div>
        ) : (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: a diff's lines have no ids
            key={i}
            data-op={l.op}
            className={
              l.op === "add"
                ? "bg-primary/10"
                : l.op === "remove"
                  ? "bg-destructive/10 text-muted-foreground line-through"
                  : undefined
            }
          >
            {l.op === "add" ? "+ " : l.op === "remove" ? "− " : "  "}
            {l.words
              ? l.words.map((w, k) =>
                  w.op === "same" ? (
                    w.text
                  ) : (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: a line's runs have no ids
                      key={k}
                      className={w.op === "add" ? "bg-primary/20" : "bg-destructive/20"}
                    >
                      {w.text}
                    </span>
                  ),
                )
              : l.text}
          </div>
        ),
      )}
    </pre>
  );
}
