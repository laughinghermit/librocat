"use client";

import { ChevronRight } from "lucide-react";
import { Capped } from "@/components/capped";
import { type Entry, HistoryEntry } from "@/components/history-entry";
import { useViewerZone } from "@/components/local-date";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/**
 * A concept's History section: one quiet line ("3 versions") that opens
 * the audit trail under it, newest first, each entry saying who did what
 * and when, and each opening in place to what that version changed. The
 * list came with the concept; only an opened entry asks for more.
 */
export function HistoryToggle({ entries, total }: { entries: Entry[]; total: number }) {
  const zone = useViewerZone();
  const now = Date.now();
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>
        {total === 1 ? "1 version" : `${total} versions`}
        <ChevronRight className="transition-transform in-data-open:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul data-slot="history" className="mt-inner flex flex-col border-t text-sm">
          {/* The latest five, then Show all: what came with the concept, no request. */}
          <Capped limit={5} list>
            {entries.map((e) => (
              <HistoryEntry key={e.key} entry={e} zone={zone} now={now} />
            ))}
          </Capped>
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
