"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Crumb, GroupList, useGroup } from "@/components/group-list";
import { useTyped } from "@/components/library-tabs";
import {
  LibraryToolbar,
  matchesWords,
  SearchBox,
  useSelection,
} from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import type { Entry } from "@/components/review-shelf";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { EmptyLine } from "@/components/ui/empty";
import { applySelection, type Facets, optionsOf, selectionQuery } from "@/lib/filters";
import { counted, groupRows, needsGroups } from "@/lib/groups";
import { ASK_WORDS, ASKS, type Ask, askOf, GROUPS, type Group } from "@/lib/review-groups";
import { shelfName } from "@/lib/shelves";

/** A row's Kind (what it's about, lowercase as the address has it: `?kind=outdated`) and its Shelf. */
const FACETS: Facets<Entry> = {
  kind: (e) => [e.group.toLowerCase()],
  shelf: (e) => (e.shelf === null ? [] : [e.shelf]),
  at: (e) => e.at,
};

const rank = (e: Entry) => ASKS.indexOf(e.ask);

/** A page's rows under hairlines, as every Library list's. */
function Rows({ rows }: { rows: Entry[] }) {
  return (
    <ul className="flex flex-col border-t">
      {rows.map((e) => (
        <li key={e.key} data-slot="library-row" className="relative border-b">
          {e.node}
        </li>
      ))}
    </ul>
  );
}

/**
 * Needs you's list (docs/design.md, "Each tab groups by what fits it"):
 * what waits for the person, by what they're asked to do. A short list is
 * read at once, each group a plain heading over its rows, with its
 * "Approve all" for what Libro is sure of; a long one (lib/groups.ts) is
 * its groups, one line each, a group opening in place under a breadcrumb.
 * The toolbar is every Library tab's: a search over the rows and the
 * Filter (Kind, Shelf, the date each came up, the order), the address
 * keeping them (`?kind=&shelf=`); they filter here, as you type or tick,
 * asking nothing. A decision re-renders the page in place, so the search,
 * the filters, the group and the page stay. `waiting`: the one line for
 * what an agent does first, under the list.
 */
export function ReviewQueue({
  entries,
  bulk,
  base,
  waiting,
}: {
  /** What waits for the person. */
  entries: Entry[];
  /** The page's address, for each page's link. */
  base: string;
  /** Each group's buttons for many rows at once ("Approve 3 sure review dates"). */
  bulk: Partial<Record<Ask, ReactNode[]>>;
  waiting?: ReactNode;
}) {
  const { typed: query, setTyped: setQuery } = useTyped();
  // The filters in the address, with no request: the rows are on the page.
  const { sel, toggle, setDate, clear } = useSelection();
  const narrowed =
    sel.kind.length + sel.shelf.length > 0 || sel.date !== null || Boolean(query.trim());
  const count = (g: Group) => entries.filter((e) => e.group === g).length;
  const groups = groupRows(
    entries,
    (e) => e.ask,
    (e) => e.at,
    ASKS,
  );
  const grouping = needsGroups(groups.length, entries.length);
  const group = useGroup(groups.map((g) => g.key));
  const opened = grouping ? askOf(group.open) : undefined;
  const shown = applySelection(entries, sel, FACETS)
    .filter((e) => !query.trim() || matchesWords(e.text, query))
    .filter((e) => !opened || e.ask === opened)
    // By what's asked, each group in the list's order.
    .sort((a, b) => rank(a) - rank(b));
  const filtered = selectionQuery(sel);
  const here = filtered ? `${base}${base.includes("?") ? "&" : "?"}${filtered}` : base;

  // Nothing to decide: one line says so, with no toolbar over it.
  if (entries.length === 0) {
    return (
      <div className="flex flex-col gap-section">
        <EmptyLine>Nothing needs you.</EmptyLine>
        {waiting}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-section">
      <div className="flex flex-col gap-inner">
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
            {
              key: "shelf",
              label: "Shelf",
              options: optionsOf(entries, FACETS.shelf ?? (() => []), sel.shelf, shelfName),
              picked: sel.shelf,
              onToggle: (v) => toggle("shelf", v),
            },
          ]}
          date={sel.date}
          onDate={setDate}
          onClear={clear}
        />
        {opened && (
          <Crumb
            root="All"
            href={group.hrefOf(here, null)}
            onBack={() => group.go(null)}
            label={ASK_WORDS[opened]}
            count={counted(shown.length, "item")}
            name="Group"
            control="library.group"
          >
            {!narrowed && bulk[opened] && (
              <div className="flex flex-wrap items-center gap-2">{bulk[opened]}</div>
            )}
          </Crumb>
        )}
      </div>
      {grouping && !opened && !narrowed ? (
        <GroupList
          control="library.group"
          base={base}
          onOpen={group.go}
          groups={groups.map((g) => ({
            key: g.key,
            label: ASK_WORDS[g.key as Ask],
            count: counted(g.rows.length, "item"),
            at: g.at,
            href: group.hrefOf(base, g.key),
          }))}
        />
      ) : shown.length === 0 ? (
        <EmptyLine>Nothing matches.</EmptyLine>
      ) : (
        <Paged
          key={`${filtered}:${query}:${opened ?? ""}`}
          base={opened ? group.hrefOf(here, opened) : here}
          param="rpage"
          fit
          total={shown.length}
          render={(from, to) =>
            opened ? (
              <Rows rows={shown.slice(from, to)} />
            ) : (
              <div className="flex flex-col gap-section">
                {groupRows(shown.slice(from, to), (e) => e.ask).map((g) => (
                  <section key={g.key} className="flex flex-col gap-2">
                    <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-medium text-muted-foreground">
                        {ASK_WORDS[g.key as Ask]}
                      </h2>
                      {!narrowed && bulk[g.key as Ask] && (
                        <div className="flex flex-wrap items-center gap-2">
                          {bulk[g.key as Ask]}
                        </div>
                      )}
                    </div>
                    <Rows rows={g.rows} />
                  </section>
                ))}
              </div>
            )
          }
        />
      )}
      {waiting}
    </div>
  );
}

/**
 * What waits for an agent, one quiet line under Needs you ("4 waiting for
 * your agent · it picks them up next time it works"): it opens to the rows
 * (which agent is on one, a Dismiss for what isn't worth filling), ten a
 * page. `children`: beside the line, what to copy for an agent while none
 * is connected.
 */
export function AgentWaiting({
  line,
  detail,
  rows,
  base,
  children,
}: {
  line: string;
  /** The line's second half, where there's room for it (not on a phone). */
  detail: string;
  rows: { key: string; node: ReactNode }[];
  base: string;
  children?: ReactNode;
}) {
  return (
    <Collapsible>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CollapsibleTrigger render={<Button variant="quiet" size="sm" />}>
          <span>
            {line}
            <span className="max-sm:hidden"> · {detail}</span>
          </span>
          <ChevronRight className="transition-transform in-data-open:rotate-90" />
        </CollapsibleTrigger>
        {children}
      </div>
      <CollapsibleContent>
        <div className="pt-inner">
          <Paged
            base={base}
            param="apage"
            total={rows.length}
            render={(from, to) => (
              <ul className="flex flex-col border-t">
                {rows.slice(from, to).map((r) => (
                  <li key={r.key} className="relative border-b">
                    {r.node}
                  </li>
                ))}
              </ul>
            )}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
