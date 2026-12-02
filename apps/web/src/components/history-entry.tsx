"use client";

import { type ReactNode, useEffect, useState } from "react";
import { openRevision } from "@/app/dashboard/concepts/actions";
import { useLazyView } from "@/components/lazy-view";
import { PendingBar } from "@/components/link-pending";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Item } from "@/components/ui/item";
import { Who } from "@/components/who";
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
 * A change that opens in place to what that version changed, fetched once
 * on the first open (one counted call, two revisions read); the row stays
 * as it is until it's here, a thin line under it meanwhile. `history`: it
 * opens from the Library's History tab, so reading the version in full
 * comes back there.
 */
export function RevisionRow({
  id,
  revision,
  history = false,
  children,
}: {
  id: string;
  revision: string;
  history?: boolean;
  /** The row's text. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { view, ask, arrived, settle, cancel, pending } = useLazyView(() =>
    openRevision(id, revision, history ? "history" : undefined),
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
    <>
      <PendingBar pending={pending} />
      <Collapsible open={open} onOpenChange={toggle}>
        <CollapsibleTrigger render={<Item variant="row" size="sm" />}>
          {children}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="pb-inner">{view}</div>
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}

/** What a version's sentence adds: who approved it, and when it was imported. */
export const afterwords = (e: Pick<Entry, "approver" | "importedAt">) =>
  `${e.approver ? ` Approved by ${e.approver}.` : ""}${e.importedAt ? ` Imported ${formatDate(e.importedAt)}.` : ""}`;

/**
 * An entry of a concept's own trail (its History, under its facts), under a
 * hairline: its sentence, who approved it and whether it was imported, and
 * its time quiet on the right, in the viewer's zone.
 */
export function HistoryEntry({ entry, zone, now }: { entry: Entry; zone: string; now: number }) {
  return (
    <li data-slot="history-entry" className="relative border-b">
      <RevisionRow id={entry.id} revision={entry.revision}>
        <div className="flex w-full min-w-0 flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
          <span className="min-w-0 flex-1 break-words">
            <Who>{`${entry.sentence}${afterwords(entry)}`}</Who>
          </span>
          <time
            dateTime={new Date(entry.at).toISOString()}
            className="shrink-0 text-muted-foreground tabular-nums"
          >
            {momentOf(entry.at, now, zone)}
          </time>
        </div>
      </RevisionRow>
    </li>
  );
}
