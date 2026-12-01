"use client";

import { useEffect, useState } from "react";
import { openConcept } from "@/app/dashboard/concepts/actions";
import { useLazyView } from "@/components/lazy-view";
import { RowText } from "@/components/library-list";
import { PendingBar } from "@/components/link-pending";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Item } from "@/components/ui/item";

export type Row = {
  id: string;
  title: string;
  description: string;
  type: string;
  /** "draft" or "deprecated" show on the row; "stable" needs no word. */
  status: string;
  cites: number;
  /** `description` is a search's snippet, its matches in [brackets]. */
  snippet?: boolean;
  /** When it last changed: the timeline's order (a search's rows have none). */
  updatedAt?: number;
  /** Who wrote it, in words: "Maya, Claude Code" (dashboard.ts whoOf). */
  by?: string | null;
};

/** Only a status worth a glance gets a badge: a stable concept needs none. */
export const STATUS: Record<string, string> = { draft: "Draft", deprecated: "Retired" };

/** A search snippet with its matched words in bold, not in brackets. */
function Snippet({ text }: { text: string }) {
  // A snippet cut off mid-match leaves an open bracket at its end.
  return text
    .replace(/\[([^\]]*)$/, "$1")
    .split(/\[([^[\]]+)\]/)
    .map((part, i) =>
      i % 2 === 1 ? (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one string, in order
        <strong key={i} className="font-medium text-foreground">
          {part}
        </strong>
      ) : (
        part
      ),
    );
}

/**
 * One concept on the timeline, the Library's row (RowText): its title, who
 * wrote it and when, and one line of what it says. The whole row opens it
 * right under itself, fetched once (one counted call) and kept; the
 * address follows, so a refresh or a shared link opens the concept's page.
 */
export function ConceptRow({
  row,
  href,
  listHref,
  when,
}: {
  row: Row;
  /** The concept's own address. */
  href: string;
  /** The list's address, for when it closes. */
  listHref: string;
  /** When it last changed (ms), for its stamp. */
  when?: number;
}) {
  const [open, setOpen] = useState(false);
  const { view, ask, arrived, settle, cancel, pending, onPointerEnter } = useLazyView(() =>
    openConcept(row.id),
  );

  // The row stays as it is until its concept is here (a thin line under it
  // meanwhile), then opens: no grey placeholders, nothing jumps.
  useEffect(() => {
    if (arrived) {
      settle();
      setOpen(true);
    }
  }, [arrived, settle]);

  function toggle(next: boolean) {
    if (next) {
      window.history.replaceState(null, "", href);
      if (ask()) setOpen(true);
      return;
    }
    cancel();
    setOpen(false);
    if (window.location.pathname === new URL(href, window.location.href).pathname) {
      window.history.replaceState(null, "", listHref);
    }
  }

  return (
    <div className="scroll-mt-20" onPointerEnter={onPointerEnter}>
      <PendingBar pending={pending} />
      <Collapsible open={open} onOpenChange={toggle}>
        <CollapsibleTrigger render={<Item variant="row" size="sm" />}>
          <RowText
            title={row.title}
            badges={STATUS[row.status] && <Badge variant="outline">{STATUS[row.status]}</Badge>}
            who={row.by}
            when={when}
            line={
              row.description &&
              (row.snippet ? <Snippet text={row.description} /> : row.description)
            }
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="pb-4">{view}</div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
