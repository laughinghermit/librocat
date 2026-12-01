"use client";

import { type ReactNode, useState } from "react";
import { FilterChips, matchesWords, OrderToolbar } from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import type { Entry } from "@/components/review-shelf";
import { GROUPS, type Group } from "@/lib/review-groups";

/**
 * Needs you's list, with the toolbar every Library tab has: a search over
 * the rows and the Filter (the order), then chips for its groups (Missing,
 * Outdated, Duplicates, Changes), the words on the rows' badges, and a
 * one-click button for a whole group whenever there is one; ten rows a
 * page, under hairlines as the other tabs' rows. Both filter here, as you
 * type: the rows are on the page. A decision re-renders the page in place,
 * so the search, the filter, and the page stay; a group left empty falls
 * back to all.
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
  const [query, setQuery] = useState("");
  const [asked, setAsked] = useState<Group | undefined>();
  const count = (g: Group) => entries.filter((e) => e.group === g).length;
  // A group left empty (its last row decided) falls back to all.
  const group = asked && count(asked) > 0 ? asked : undefined;
  const shown = entries.filter(
    (e) => (!group || e.group === group) && (!query || matchesWords(e.text, query)),
  );

  return (
    <div className="flex flex-col gap-section">
      <OrderToolbar placeholder="Search what needs you" value={query} onChange={setQuery}>
        <FilterChips
          label="Type"
          options={GROUPS.map((g) => ({ value: g, label: g, count: count(g) }))}
          value={group}
          onPick={(v) => setAsked(v as Group | undefined)}
        />
        {actions}
      </OrderToolbar>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing matches.</p>
      ) : (
        <Paged
          key={`${group ?? "all"}:${query}`}
          base={base}
          param="rpage"
          gap="none"
          items={shown.map((e) => (
            <li key={e.key} className="border-b">
              {e.node}
            </li>
          ))}
        />
      )}
    </div>
  );
}
