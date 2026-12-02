"use client";

import type { ReactNode } from "react";
import { DayGroups } from "@/components/library-list";
import { useTyped } from "@/components/library-tabs";
import {
  LibraryToolbar,
  matchesWords,
  SearchBox,
  useSelection,
} from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import type { Entry } from "@/components/review-shelf";
import { EmptyLine } from "@/components/ui/empty";
import { applySelection, type Facets, selectionQuery } from "@/lib/filters";
import { GROUPS, type Group } from "@/lib/review-groups";

/** A row's Kind: its group, lowercase as the address has it (`?kind=missing,changes`). */
const FACETS: Facets<Entry> = { kind: (e) => [e.group.toLowerCase()], at: (e) => e.at };

/**
 * Needs you's list, with the toolbar every Library tab has: a search over
 * the rows and the Filter, which holds its kinds (Changes, Missing,
 * Outdated, Duplicates, the words on the rows' badges; tick any), the date
 * each came up, and the order, the address keeping them (`?kind=`). They filter here, as you
 * type or tick: the rows are on the page, so neither asks the server. (No
 * Who: the rows don't all carry one.) The buttons for a whole group sit on
 * one line over the list, only when one applies; a page of rows under
 * hairlines as the other tabs' rows. A decision re-renders the page in
 * place, so the search, the kinds, and the page stay.
 */
export function ReviewQueue({
  entries,
  actions,
  base,
}: {
  entries: Entry[];
  /** The page's address, for each page's link. */
  base: string;
  /** Buttons for a whole group, such as setting every suggested date. */
  actions: ReactNode[];
}) {
  const { typed: query, setTyped: setQuery } = useTyped();
  // The kinds in the address, with no request: the rows are on the page.
  const { sel, toggle, setDate, clear } = useSelection();
  const narrowed = sel.kind.length > 0 || sel.date !== null || Boolean(query);
  const count = (g: Group) => entries.filter((e) => e.group === g).length;
  const shown = applySelection(entries, sel, FACETS).filter(
    (e) => !query || matchesWords(e.text, query),
  );
  const filtered = selectionQuery(sel);

  return (
    <div className="flex flex-col gap-section">
      <LibraryToolbar
        search={
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Search what needs you"
            size="lg"
          />
        }
        facets={[
          {
            key: "kind",
            label: "Kind",
            options: GROUPS.map((g) => ({ value: g.toLowerCase(), label: g, count: count(g) })),
            picked: sel.kind,
            onToggle: (v) => toggle("kind", v),
          },
        ]}
        date={sel.date}
        onDate={setDate}
        onClear={clear}
      />
      <div className="flex flex-col gap-inner">
        {actions.length > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
        )}
        {shown.length === 0 ? (
          <EmptyLine>Nothing matches.</EmptyLine>
        ) : (
          <Paged
            key={`${filtered}:${query}`}
            base={filtered ? `${base}${base.includes("?") ? "&" : "?"}${filtered}` : base}
            param="rpage"
            fit
            total={shown.length}
            render={(from, to, fit) => (
              <DayGroups
                headings={!narrowed && from === 0 && to === shown.length}
                fit={fit}
                rows={shown.slice(from, to)}
                at={(e) => e.at}
                rowKey={(e) => e.key}
                row={(e) => e.node}
              />
            )}
          />
        )}
      </div>
    </div>
  );
}
