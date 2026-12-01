"use client";

import { useSearchParams } from "next/navigation";
import { ConceptRow, type Row } from "@/components/concept-row";
import { DayGroups } from "@/components/library-list";
import { useTyped } from "@/components/library-tabs";
import { matchesWords } from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import { EmptyLine } from "@/components/ui/empty";
import { TIMELINE_PAGE as PER_PAGE } from "@/lib/timeline";

export type Listed = { row: Row; href: string };

/**
 * Concepts' timeline: the rows newest first, under the timeline's headings
 * (DayGroups), each page's own; a search's, by best match, with none. What's
 * typed in the search narrows the rows here as you type, asking nothing. A
 * read brings up to 100 rows: they page here, PER_PAGE at a time, with no
 * call, and past them `more` is the next read's address, its pages
 * numbered on from these (`offset`).
 */
export function ConceptList({
  items,
  listHref,
  more,
  offset,
  first,
}: {
  items: Listed[];
  listHref: string;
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

  if (matching.length === 0) {
    return <EmptyLine>Nothing on this page matches. Press Enter to search the library.</EmptyLine>;
  }
  return (
    <Paged
      key={narrowing}
      base={listHref}
      perPage={PER_PAGE}
      offset={narrowing ? 0 : offset}
      first={first}
      more={narrowing ? null : more}
      total={matching.length}
      render={(from, to) => (
        <DayGroups
          rows={matching.slice(from, to)}
          at={(c) => c.row.updatedAt}
          rowKey={(c) => c.row.id}
          row={(c) => (
            <ConceptRow row={c.row} href={c.href} listHref={listHref} when={c.row.updatedAt} />
          )}
        />
      )}
    />
  );
}
