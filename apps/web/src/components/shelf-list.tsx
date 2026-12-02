"use client";

import { ChevronRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Stamp } from "@/components/library-list";
import { useTyped } from "@/components/library-tabs";
import { matchesWords } from "@/components/library-toolbar";
import { LinkPending } from "@/components/link-pending";
import { Paged } from "@/components/paged";
import { TabLink } from "@/components/tab-link";
import { EmptyLine } from "@/components/ui/empty";
import { Item, ItemEntry, ItemEntryTitle, ItemMeta } from "@/components/ui/item";
import { NavLink } from "@/components/ui/nav-link";
import { agentMark } from "@/lib/agent-policy";
import { CONCEPTS } from "@/lib/hrefs";
import { conceptCount, shelfHref, shelfName } from "@/lib/shelves";
import { quiet } from "@/lib/utils";

export type Shelf = { shelf: string; count: number; updatedAt: number };

/**
 * Concepts' first view, the library's shelves: the sections its concepts
 * are filed in, the one changed last first (or first changed, the Filter's
 * order). A row is a shelf's name, how many concepts it holds and when one
 * last changed; it opens the shelf in place, its concepts as the usual
 * rows. The rows came with the page (the shelves table: no concept is
 * read), so typing narrows them and paging asks nothing. `more`: the
 * library has more shelves than one read brings.
 */
export function ShelfList({ shelves, more }: { shelves: Shelf[]; more: boolean }) {
  const { typed } = useTyped();
  const oldest = useSearchParams().get("sort") === "oldest";
  const words = typed.trim();
  const ordered = oldest ? [...shelves].reverse() : shelves;
  const shown = words ? ordered.filter((s) => matchesWords(shelfName(s.shelf), words)) : ordered;
  if (shown.length === 0) {
    return <EmptyLine>No shelf by that name. Press Enter to search the library.</EmptyLine>;
  }
  return (
    <div className="flex flex-col gap-inner">
      <Paged
        key={`${words}:${oldest}`}
        base={CONCEPTS}
        param="spage"
        fit
        total={shown.length}
        render={(from, to) => (
          <ul className="flex flex-col border-t">
            {shown.slice(from, to).map((s) => (
              <li key={s.shelf} data-slot="library-row" className="relative border-b">
                <Item
                  variant="row"
                  size="sm"
                  render={
                    <NavLink
                      href={shelfHref(s.shelf)}
                      prefetch={false}
                      {...agentMark("library.shelf")}
                    />
                  }
                >
                  <span className="flex w-full min-w-0 items-center gap-4">
                    <ItemEntry className="flex-1">
                      <ItemEntryTitle className="min-w-0 break-words">
                        {shelfName(s.shelf)}
                      </ItemEntryTitle>
                    </ItemEntry>
                    <ItemMeta
                      when={
                        <>
                          <span>{conceptCount(s.count)}</span>
                          <span className="w-20 text-right">
                            <Stamp at={s.updatedAt} />
                          </span>
                        </>
                      }
                    />
                  </span>
                  <LinkPending />
                </Item>
              </li>
            ))}
          </ul>
        )}
      />
      {more && !words && (
        <p className="text-sm text-muted-foreground">
          The shelves changed most recently. Search to reach the rest.
        </p>
      )}
    </div>
  );
}

/**
 * Concepts' two views, a quiet switch under the toolbar: Shelves (the
 * sections) and Recent (every concept, newest first). Links: one request
 * each, the screen staying until the other view is here.
 */
export function CatalogViews({ view, sort }: { view: "shelves" | "recent"; sort?: string }) {
  const order = sort === "oldest" ? "sort=oldest" : "";
  return (
    <nav aria-label="View" className="-mx-2.5 flex items-center gap-1">
      <TabLink
        href={`${CONCEPTS}${order ? `?${order}` : ""}`}
        current={view === "shelves"}
        variant="pill"
        size="sm"
        control="library.catalog"
      >
        Shelves
      </TabLink>
      <TabLink
        href={`${CONCEPTS}?view=recent${order ? `&${order}` : ""}`}
        current={view === "recent"}
        variant="pill"
        size="sm"
        control="library.catalog"
      >
        Recent
      </TabLink>
    </nav>
  );
}

/** Where an open shelf is: "Shelves › deploys", the first one click back to the shelves. */
export function ShelfCrumb({ shelf, count }: { shelf: string; count?: number }) {
  return (
    <nav aria-label="Shelf" className="flex min-w-0 items-center gap-1.5 text-sm">
      <NavLink href={CONCEPTS} prefetch={false} className={quiet} {...agentMark("library.shelf")}>
        Shelves
      </NavLink>
      <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      <span aria-current="page" className="min-w-0 truncate font-medium">
        {shelfName(shelf)}
      </span>
      {count !== undefined && (
        <span className="shrink-0 text-muted-foreground tabular-nums">{conceptCount(count)}</span>
      )}
    </nav>
  );
}
