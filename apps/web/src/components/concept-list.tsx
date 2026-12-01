"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { ConceptRow, type Row } from "@/components/concept-row";
import { useTyped } from "@/components/library-tabs";
import { matchesWords } from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import { ItemGroupLabel } from "@/components/ui/item";
import { byDay, TIMELINE_PAGE as PER_PAGE, stampOf } from "@/lib/timeline";

export type Listed = { row: Row; href: string; view?: ReactNode };

/**
 * Concepts' timeline: the rows newest first, under plain day headings
 * ("Today", "Yesterday", "Nov 28"), each page's own; a search's, by best
 * match, with none. What's typed in the search narrows the rows here as
 * you type, asking nothing. A read brings up to 100 rows: they page here,
 * PER_PAGE at a time, with no call, and past them `more` is the next
 * read's address, its pages numbered on from these (`offset`). It opens
 * on the page that holds the open concept.
 */
export function ConceptList({
  items,
  listHref,
  openAt,
  more,
  offset,
  first,
}: {
  items: Listed[];
  listHref: string;
  /** Where the open concept is in `items` (-1: none): the list shows its page. */
  openAt: number;
  /** The next 100 rows' address, when there are more. */
  more: string | null;
  /** Pages of earlier reads, before these rows. */
  offset: number;
  /** Page 1's address, when there are earlier reads. */
  first?: string;
}) {
  const { typed } = useTyped();
  const q = useSearchParams().get("q") ?? "";
  // The words typed narrow the rows; a search that has run is already by them.
  const narrowing = typed.trim() && typed.trim() !== q ? typed.trim() : "";
  const matching = narrowing
    ? items.filter((c) => matchesWords(`${c.row.title} ${c.row.description}`, narrowing))
    : items;
  const zone = useViewerZone();
  const now = Date.now();

  if (matching.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing here matches. Press Enter to search the whole library.
      </p>
    );
  }
  return (
    <Paged
      key={narrowing}
      base={listHref}
      perPage={PER_PAGE}
      start={openAt >= 0 && !narrowing ? Math.floor(openAt / PER_PAGE) + 1 : undefined}
      offset={narrowing ? 0 : offset}
      first={first}
      more={narrowing ? null : more}
      total={matching.length}
      render={(from, to) => (
        <div className="flex flex-col gap-section">
          {byDay(matching.slice(from, to), (c) => c.row.updatedAt, now, zone).map((g) => (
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
        </div>
      )}
    />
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
