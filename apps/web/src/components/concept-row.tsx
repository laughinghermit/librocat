"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { openConcept } from "@/app/dashboard/concepts/actions";
import { useLazyView, ViewSkeleton } from "@/components/lazy-view";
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
const STATUS: Record<string, string> = { draft: "Draft", deprecated: "Retired" };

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

const hhmm = (at: number, timeZone?: string) =>
  new Date(at)
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone })
    .toLowerCase();

/**
 * The time of day a row changed, where the viewer is ("2:14 pm"). The
 * server can't know the viewer's time zone, so it renders UTC's until the
 * page loads.
 */
function TimeOfDay({ at }: { at: number }) {
  const [text, setText] = useState(() => hhmm(at, "UTC"));
  useEffect(() => setText(hhmm(at)), [at]);
  return (
    <time dateTime={new Date(at).toISOString()} className="tabular-nums">
      {text}
    </time>
  );
}

/**
 * One concept on the timeline, under a hairline: its title, one line of
 * what it says, and who wrote it and when, quiet on the right. The whole
 * row opens it right under itself, fetched once (one counted call) and
 * kept; the address follows, so a refresh or a shared link opens it again.
 * `view` is the concept already rendered, when the page opened on it.
 */
export function ConceptRow({
  row,
  href,
  listHref,
  view: initial,
  recent = true,
}: {
  row: Row;
  /** The concept's own address. */
  href: string;
  /** The list's address, for when it closes. */
  listHref: string;
  view?: ReactNode;
  /** Changed today or yesterday: its time of day shows; older, its day heading says enough. */
  recent?: boolean;
}) {
  const [open, setOpen] = useState(initial !== undefined);
  const { view, setView, warm, onPointerEnter } = useLazyView(() => openConcept(row.id), initial);
  const self = useRef<HTMLDivElement>(null);

  // The address names this concept (a link to it, or its own page): it
  // opens, with the view the page brought, at the top of the screen. When
  // the address moves on to another concept, it closes.
  const named = initial !== undefined;
  const wasNamed = useRef(named);
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a change of address only, not of the view's object
  useEffect(() => {
    if (named) {
      setOpen(true);
      setView(initial);
      const top = self.current?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight / 2) self.current?.scrollIntoView({ block: "start" });
    } else if (wasNamed.current) setOpen(false);
    wasNamed.current = named;
  }, [named]);

  async function toggle(next: boolean) {
    setOpen(next);
    if (next) window.history.replaceState(null, "", href);
    else if (window.location.pathname === new URL(href, window.location.href).pathname) {
      window.history.replaceState(null, "", listHref);
    }
    if (next) warm();
  }

  const when = row.updatedAt && recent ? <TimeOfDay at={row.updatedAt} /> : null;
  return (
    <div ref={self} className="scroll-mt-20 border-b" onPointerEnter={onPointerEnter}>
      <Collapsible open={open} onOpenChange={toggle}>
        <CollapsibleTrigger render={<Item variant="row" size="sm" />}>
          <div data-slot="concept-row" className="flex w-full min-w-0 flex-col gap-1">
            <div className="flex items-baseline gap-4">
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-serif text-base font-medium">{row.title}</span>
                {STATUS[row.status] && <Badge variant="outline">{STATUS[row.status]}</Badge>}
              </span>
              {(row.by || when) && (
                <span className="flex shrink-0 gap-3 text-sm text-muted-foreground">
                  {row.by && <span className="hidden sm:inline">{row.by}</span>}
                  {when}
                </span>
              )}
            </div>
            {row.description && (
              <p className="line-clamp-1 text-sm text-muted-foreground">
                {row.snippet ? <Snippet text={row.description} /> : row.description}
              </p>
            )}
            {row.by && <p className="text-sm text-muted-foreground sm:hidden">{row.by}</p>}
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="pb-4">{view ?? <ViewSkeleton />}</div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
