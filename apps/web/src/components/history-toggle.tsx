"use client";

import type { ReactNode } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/** A concept's "N versions": clicking it opens the versions under it. */
export function HistoryToggle({ count, children }: { count: number; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger>
        <span className="font-medium text-foreground underline-offset-4 hover:underline">
          {count} versions
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pt-2">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
