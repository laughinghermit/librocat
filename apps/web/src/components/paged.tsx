"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ItemGroup } from "@/components/ui/item";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { pagesAround } from "@/lib/library-tabs";

/** The address with `param` set to page `p` (the first page has none). */
function withPage(href: string, param: string, p: number): string {
  const url = new URL(href, "http://x");
  if (p > 1) url.searchParams.set(param, String(p));
  else url.searchParams.delete(param);
  return `${url.pathname}${url.search}`;
}

/**
 * A list, `perPage` at a time, with shadcn's Pagination under it: every
 * long list on the dashboard pages this way. Paging is here, with no call;
 * the page shows in the address (`param`) so a refresh keeps it. When the
 * list shrinks (a decision took an item), the page stays in range. `more`
 * is the address of what comes after the last page, when there is more.
 *
 * A list read in parts (the Library's timeline, 100 rows a read) numbers
 * its pages across them: `offset` pages came before these rows, and
 * `first` is the address of page 1. `render` draws a page's rows itself
 * (the timeline groups them under day headings), from `total` rows.
 */
export function Paged({
  items,
  total,
  render,
  start,
  perPage = 10,
  param = "page",
  base,
  more = null,
  moreLabel = "Next",
  offset = 0,
  first,
  gap,
}: {
  /** The rows; or `total` and `render`. */
  items?: ReactNode[];
  total?: number;
  /** A page's rows, from `from` up to `to` (not included). */
  render?: (from: number, to: number) => ReactNode;
  /** The list's own address, for each page's link. */
  base: string;
  /** The page to show first (1-based, of these rows); else the address's. */
  start?: number;
  perPage?: number;
  param?: string;
  more?: string | null;
  moreLabel?: string;
  /** Pages before these rows, read before (the timeline's earlier reads). */
  offset?: number;
  /** Page 1's address, when `offset` pages came before. */
  first?: string;
  /** `none`: rows under hairlines, touching (the Library's lists). */
  gap?: "none";
}) {
  const params = useSearchParams();
  const length = items?.length ?? total ?? 0;
  const count = Math.max(1, Math.ceil(length / perPage));
  // The page it opens on: `start`, else the address's (of the whole list:
  // these rows start at page `offset` + 1), read once.
  const [asked, setAsked] = useState(() => {
    const named = Number(params.get(param)) - offset;
    return start ?? (Number.isInteger(named) && named > 0 ? named : 1);
  });
  // A new address (a link to a concept on another page) picks the page.
  useEffect(() => {
    if (start !== undefined) setAsked(start);
  }, [start]);
  // A new order (`?sort=`) starts the list over, from `start`.
  const order = params.get("sort");
  const [ordered, setOrdered] = useState(order);
  if (ordered !== order) {
    setOrdered(order);
    setAsked(start ?? 1);
  }
  const page = Math.min(Math.max(1, asked), count);
  const from = (page - 1) * perPage;
  const to = Math.min(from + perPage, length);
  const top = useRef<HTMLDivElement>(null);

  const go = (p: number) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setAsked(p);
    window.history.replaceState(null, "", withPage(window.location.href, param, p + offset));
    // The new page starts where the list does, when that's above the screen.
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView();
  };
  const href = (p: number) => withPage(base, param, p + offset);

  const rows = render ? render(from, to) : (items ?? []).slice(from, to);
  // Numbered across reads: pages of an earlier read, but the first, aren't linked.
  const numbers = pagesAround(page + offset, count + offset).reduce<(number | null)[]>((out, p) => {
    const linked = p !== null && (p > offset || (p === 1 && first !== undefined));
    if (linked) out.push(p);
    else if (out.at(-1) !== null) out.push(null);
    return out;
  }, []);

  return (
    <div ref={top} className="flex scroll-mt-20 flex-col gap-4">
      {render ? (
        rows
      ) : gap === "none" ? (
        <ul className="flex flex-col border-t">{rows}</ul>
      ) : (
        <ItemGroup>{rows}</ItemGroup>
      )}
      {(count > 1 || more || offset > 0) && (
        <Pagination>
          <PaginationContent>
            {page > 1 && (
              <PaginationItem>
                <PaginationPrevious href={href(page - 1)} onClick={go(page - 1)} />
              </PaginationItem>
            )}
            {numbers.map((p, i) =>
              p === null ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: a gap has no other identity
                <PaginationItem key={`gap-${i}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : p <= offset ? (
                <PaginationItem key={p}>
                  <PaginationLink href={first} navigate>
                    {p}
                  </PaginationLink>
                </PaginationItem>
              ) : (
                <PaginationItem key={p}>
                  <PaginationLink
                    href={href(p - offset)}
                    isActive={p - offset === page}
                    onClick={go(p - offset)}
                  >
                    {p}
                  </PaginationLink>
                </PaginationItem>
              ),
            )}
            {page < count ? (
              <PaginationItem>
                <PaginationNext href={href(page + 1)} onClick={go(page + 1)} />
              </PaginationItem>
            ) : (
              more && (
                <PaginationItem>
                  <PaginationNext href={more} text={moreLabel} navigate />
                </PaginationItem>
              )
            )}
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}
