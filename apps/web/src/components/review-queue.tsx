"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { DayGroups } from "@/components/library-list";
import { useTyped } from "@/components/library-tabs";
import { ChoiceGroup, matchesWords, OrderToolbar } from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import type { Entry } from "@/components/review-shelf";
import { EmptyLine } from "@/components/ui/empty";
import { GROUPS, type Group, kindOf } from "@/lib/review-groups";
import { TIMELINE_PAGE } from "@/lib/timeline";

/**
 * Needs you's list, with the toolbar every Library tab has: a search over
 * the rows and the Filter, which holds its kinds (Changes, Missing,
 * Outdated, Duplicates, the words on the rows' badges) before the order; a
 * kind in use shows as a chip under the search, as Concepts' filters do,
 * and the address keeps it (`?kind=`). Both filter here, as you type or
 * pick: the rows are on the page, so neither asks the server. The buttons
 * for a whole group sit on one line over the list, only when one applies;
 * ten rows a page, under hairlines as the other tabs' rows. A decision
 * re-renders the page in place, so the search, the kind, and the page
 * stay; a kind left empty falls back to all.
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
  const asked = kindOf(useSearchParams().get("kind"));
  const count = (g: Group) => entries.filter((e) => e.group === g).length;
  // A kind left empty (its last row decided) falls back to all.
  const group = asked && count(asked) > 0 ? asked : undefined;
  const shown = entries.filter(
    (e) => (!group || e.group === group) && (!query || matchesWords(e.text, query)),
  );
  // The address keeps the kind, with no request: the rows are on the page.
  const pick = (kind: Group | undefined) => {
    const url = new URL(window.location.href);
    if (kind) url.searchParams.set("kind", kind.toLowerCase());
    else url.searchParams.delete("kind");
    url.searchParams.delete("rpage");
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  };

  return (
    <div className="flex flex-col gap-section">
      <OrderToolbar
        placeholder="Search what needs you"
        value={query}
        onChange={setQuery}
        filters={
          <ChoiceGroup
            label="Kind"
            options={GROUPS.map((g) => ({ value: g, label: g, count: count(g) }))}
            value={group}
            onPick={(v) => pick(kindOf(v))}
          />
        }
        chips={group ? [{ label: group, clear: () => pick(undefined) }] : []}
      />
      <div className="flex flex-col gap-inner">
        {actions.length > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
        )}
        {shown.length === 0 ? (
          <EmptyLine>Nothing matches.</EmptyLine>
        ) : (
          <Paged
            key={`${group ?? "all"}:${query}`}
            base={
              group ? `${base}${base.includes("?") ? "&" : "?"}kind=${group.toLowerCase()}` : base
            }
            param="rpage"
            perPage={TIMELINE_PAGE}
            total={shown.length}
            render={(from, to) => (
              <DayGroups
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
