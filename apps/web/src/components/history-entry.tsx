"use client";

import { useEffect, useState } from "react";
import { openRevision } from "@/app/dashboard/concepts/actions";
import { useLazyView } from "@/components/lazy-view";
import { PendingBar } from "@/components/link-pending";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Item } from "@/components/ui/item";
import { momentOf } from "@/lib/timeline";
import { formatDate } from "@/lib/utils";

/** One change in an audit trail: which version of which concept, who did what in a sentence, and when. */
export type Entry = {
  key: string;
  /** The concept's id now, to read the version. */
  id: string;
  revision: string;
  /** "Maya, with Claude Code, updated the body and tags." */
  sentence: string;
  at: number;
  /** Who approved it, when the library approved changes. */
  approver?: string | null;
  /** When it came in with an import: its own library recorded it, not this one. */
  importedAt?: number | null;
};

/**
 * A History entry under a hairline: its sentence, who approved it and
 * whether it was imported, and its time quiet on the right, in the
 * viewer's zone. A click opens what that version changed right under it,
 * fetched once on the first open (one counted call, two revisions read);
 * the row stays as it is until it's here, a thin line under it meanwhile.
 */
export function HistoryEntry({ entry, zone, now }: { entry: Entry; zone: string; now: number }) {
  const [open, setOpen] = useState(false);
  const { view, ask, arrived, settle, cancel, pending } = useLazyView(() =>
    openRevision(entry.id, entry.revision),
  );
  useEffect(() => {
    if (arrived) {
      settle();
      setOpen(true);
    }
  }, [arrived, settle]);

  function toggle(next: boolean) {
    if (next) {
      if (ask()) setOpen(true);
      return;
    }
    cancel();
    setOpen(false);
  }

  return (
    <li data-slot="history-entry" className="relative border-b">
      <PendingBar pending={pending} />
      <Collapsible open={open} onOpenChange={toggle}>
        <CollapsibleTrigger render={<Item variant="row" size="sm" />}>
          <div className="flex w-full min-w-0 flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
            <span className="min-w-0 flex-1 break-words">
              {entry.sentence}
              {entry.approver && ` Approved by ${entry.approver}.`}
              {entry.importedAt && ` Imported ${formatDate(entry.importedAt)}.`}
            </span>
            <time
              dateTime={new Date(entry.at).toISOString()}
              className="shrink-0 text-muted-foreground tabular-nums"
            >
              {momentOf(entry.at, now, zone)}
            </time>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="pb-inner">{view}</div>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}
