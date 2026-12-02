"use client";

import { useSearchParams } from "next/navigation";
import { ConceptRow, type Row } from "@/components/concept-row";
import { DayGroups } from "@/components/library-list";
import { useTyped } from "@/components/library-tabs";
import { matchesWords } from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import { EmptyLine } from "@/components/ui/empty";

export type Listed = { row: Row; href: string };

/**
 * Concepts' rows, newest first (a search's by best match): the whole
 * library's (Recent), a shelf's, or what a filter keeps. What's typed in
 * the search narrows the rows here as you type, asking nothing. A read
 * brings up to 100 rows: they page here, a window's worth at a time
 * (Paged `fit`), with no call, and past them `more` is the next read's
 * address, its pages numbered on from these (`offset`). `headings`: Recent
 * with nothing narrowing it may keep the day headings (DayGroups).
 */
export function ConceptList({
  items,
  listHref,
  more,
  offset,
  first,
  headings = false,
}: {
  items: Listed[];
  listHref: string;
  /** The next 100 rows' address, when there are more. */
  more: string | null;
  /** Pages of earlier reads, before these rows. */
  offset: number;
  /** Page 1's address, when there are earlier reads. */
  first?: string;
  headings?: boolean;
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
      fit
      offset={narrowing ? 0 : offset}
      first={first}
      more={narrowing ? null : more}
      moreFrom="from"
      total={matching.length}
      render={(from, to, fit) => (
        <DayGroups
          headings={headings && !narrowing && !more && from === 0 && to === matching.length}
          fit={fit}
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
