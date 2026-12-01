"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { ButtonLink } from "@/components/button-link";
import { ConceptRow, type Row } from "@/components/concept-row";
import { useLibraryView } from "@/components/library-tabs";
import { matchesWords } from "@/components/library-toolbar";
import { Button } from "@/components/ui/button";
import { ItemGroupLabel } from "@/components/ui/item";
import { byDay, stampOf } from "@/lib/timeline";

/** Rows the timeline shows at first, and how many more each Load earlier adds. */
const STEP = 20;

export type Listed = { row: Row; href: string; view?: ReactNode };

/**
 * The main screen's timeline: the rows newest first, under plain day
 * headings ("Today", "Yesterday", "Nov 28"); a search's, by best match,
 * with none. What's typed in the search narrows the rows here as you type,
 * asking nothing. The server loads up to 100 rows: Load earlier shows
 * STEP more of them in place, and past them `more` is the next 100's
 * address. It starts with the open concept shown.
 */
export function ConceptList({
  items,
  listHref,
  openAt,
  more,
}: {
  items: Listed[];
  listHref: string;
  /** Where the open concept is in `items` (-1: none): the list shows it. */
  openAt: number;
  /** The next 100 rows' address, when there are more. */
  more: string | null;
}) {
  const { typed } = useLibraryView();
  const q = useSearchParams().get("q") ?? "";
  const [count, setCount] = useState(Math.max(STEP, openAt + 1));
  // A new list (a filter, an order, the next 100) starts from its top.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new list, not on each render
  useEffect(() => setCount(Math.max(STEP, openAt + 1)), [items.length, openAt]);
  // The words typed narrow the rows; a search that has run is already by them.
  const narrowing = typed.trim() && typed.trim() !== q ? typed.trim() : "";
  const matching = narrowing
    ? items.filter((c) => matchesWords(`${c.row.title} ${c.row.description}`, narrowing))
    : items;
  const shown = matching.slice(0, count);
  const zone = useViewerZone();
  const now = Date.now();
  const groups = byDay(shown, (c) => c.row.updatedAt, now, zone);

  if (matching.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing here matches. Press Enter to search the whole library.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-section">
      {groups.map((g) => (
        <section key={`${g.day}:${g.rows[0]?.row.id}`} className="flex flex-col">
          {g.day && <ItemGroupLabel>{g.day}</ItemGroupLabel>}
          <div className="border-t">
            {g.rows.map((c) => (
              <ConceptRow
                key={c.row.id}
                row={c.row}
                href={c.href}
                listHref={listHref}
                view={c.view}
                stamp={
                  c.row.updatedAt === undefined
                    ? undefined
                    : stampOf(c.row.updatedAt, g.recent, now, zone)
                }
              />
            ))}
          </div>
        </section>
      ))}
      {matching.length > count ? (
        <Button variant="quiet" className="self-start" onClick={() => setCount((n) => n + STEP)}>
          Load earlier
        </Button>
      ) : (
        more &&
        !narrowing && (
          <ButtonLink
            href={more}
            prefetch={false}
            scroll={false}
            variant="quiet"
            className="self-start"
          >
            Load earlier
          </ButtonLink>
        )
      )}
    </div>
  );
}

/**
 * The viewer's time zone, for the timeline's headings and its rows' times
 * and dates alike: UTC on the server and in the first render (so hydration
 * matches), the browser's own right after.
 */
function useViewerZone(): string {
  const [zone, setZone] = useState("UTC");
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  return zone;
}
