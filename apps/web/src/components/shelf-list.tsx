"use client";

import { useSearchParams } from "next/navigation";
import { Crumb, GroupList } from "@/components/group-list";
import { useTyped } from "@/components/library-tabs";
import { matchesWords } from "@/components/library-toolbar";
import { TabLink } from "@/components/tab-link";
import { EmptyLine } from "@/components/ui/empty";
import { CONCEPTS } from "@/lib/hrefs";
import { conceptCount, needsHref, shelfHref, shelfName } from "@/lib/shelves";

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
export function ShelfList({
  shelves,
  more,
  needs = {},
}: {
  shelves: Shelf[];
  more: boolean;
  /** Each shelf's count of items waiting for the person ("" is General): a small count that opens Needs you on them. */
  needs?: Record<string, number>;
}) {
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
      <GroupList
        key={`${words}:${oldest}`}
        control="library.shelf"
        base={CONCEPTS}
        param="spage"
        groups={shown.map((s) => {
          const waiting = needs[s.shelf] ?? 0;
          return {
            key: s.shelf,
            label: shelfName(s.shelf),
            count: conceptCount(s.count),
            at: s.updatedAt,
            href: shelfHref(s.shelf),
            ...(waiting > 0 ? { needs: { count: waiting, href: needsHref(s.shelf) } } : {}),
          };
        })}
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
    <Crumb
      root="Shelves"
      href={CONCEPTS}
      label={shelfName(shelf)}
      count={count === undefined ? undefined : conceptCount(count)}
      name="Shelf"
      control="library.shelf"
    />
  );
}
