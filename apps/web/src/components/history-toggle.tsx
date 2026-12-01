"use client";

import { type Entry, HistoryEntry } from "@/components/history-entry";
import { useViewerZone } from "@/components/local-date";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/**
 * A concept's History, one quiet line among its facts ("History  3
 * versions"): it opens, full width under them, the audit trail newest
 * first, each entry saying who did what and when, and each opening in
 * place to what that version changed. The list came with the concept; only
 * an opened entry asks for more.
 */
export function HistoryToggle({ entries, total }: { entries: Entry[]; total: number }) {
  const zone = useViewerZone();
  const now = Date.now();
  return (
    <Collapsible>
      <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 text-sm">
        <span className="text-muted-foreground">History</span>
        <CollapsibleTrigger className="justify-self-start">
          <span className="font-medium text-foreground underline-offset-4 hover:underline">
            {total === 1 ? "1 version" : `${total} versions`}
          </span>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent>
        <ul data-slot="history" className="mt-2 flex flex-col border-t text-sm">
          {entries.map((e) => (
            <HistoryEntry key={e.key} entry={e} zone={zone} now={now} />
          ))}
        </ul>
        {total > entries.length && (
          <p className="pt-2 text-sm text-muted-foreground">
            Showing the {entries.length} newest versions.
          </p>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
