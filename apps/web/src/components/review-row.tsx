"use client";

import { ChevronRight } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { openConcept } from "@/app/dashboard/concepts/actions";
import { useLazyView } from "@/components/lazy-view";
import { PendingBar } from "@/components/link-pending";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Item, ItemActions, ItemContent } from "@/components/ui/item";

/**
 * A Needs you row that opens under itself, as a concept's row does: its
 * text (the title, its kind, one line) and its chevron open it; its
 * buttons decide. What opens is `shown` (a merge's draft, already here) or
 * the concept `concept` names, fetched once (one counted call) and kept.
 */
export function ReviewRow({
  head,
  actions,
  shown,
  concept,
}: {
  /** The title with its kind, and the one line under it. */
  head: ReactNode;
  /** The decision's buttons. */
  actions: ReactNode;
  shown?: ReactNode;
  /** The concept to read, when nothing is `shown`. */
  concept?: string;
}) {
  const [open, setOpen] = useState(false);
  const { view, ask, arrived, settle, cancel, pending, onPointerEnter } = useLazyView(
    concept ? () => openConcept(concept, true) : null,
    shown,
  );
  // As a concept's row: it opens once what it shows is here, a thin line meanwhile.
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
    <div className="relative border-t first:border-t-0" onPointerEnter={onPointerEnter}>
      <PendingBar pending={pending} />
      <Collapsible open={open} onOpenChange={toggle}>
        <Item variant="line" size="sm">
          <CollapsibleTrigger render={<ItemContent />}>{head}</CollapsibleTrigger>
          <ItemActions className="basis-full flex-wrap sm:basis-auto">
            {actions}
            <CollapsibleTrigger
              render={
                <Button variant="ghost" size="icon" aria-label={open ? "Show less" : "Show more"} />
              }
            >
              <ChevronRight className="transition-transform in-data-open:rotate-90" />
            </CollapsibleTrigger>
          </ItemActions>
        </Item>
        <CollapsibleContent>
          <div className="pb-4">{view}</div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
