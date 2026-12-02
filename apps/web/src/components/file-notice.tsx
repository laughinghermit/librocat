import type { ReactNode } from "react";
import { NeedsDot } from "@/components/ui/grid";

/**
 * A document's notice, one pattern for every kind (docs/design.md, "The
 * document"): a quiet row under its meta line, a green dot when it waits
 * for the person, one sentence, and its action or switch at the right.
 * Something waits on the concept, a change is waiting, this is an older
 * version.
 */
export function FileNotice({
  children,
  action,
  waits = true,
}: {
  children: ReactNode;
  /** What to do about it: a link, or a switch (Current | Proposed). */
  action?: ReactNode;
  /** It waits for the person: the green dot. An older version doesn't. */
  waits?: boolean;
}) {
  return (
    <div
      data-slot="file-notice"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-muted/60 px-3 py-1.5 text-sm"
    >
      <p className="flex min-w-0 flex-1 basis-48 items-center gap-2">
        {waits && <NeedsDot label="Needs you" />}
        <span className="min-w-0">{children}</span>
      </p>
      {action && <div className="flex shrink-0 items-center gap-1">{action}</div>}
    </div>
  );
}
