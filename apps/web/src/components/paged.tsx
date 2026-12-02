"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { DEFAULT_ROWS, pageOfRow, pageStarts, pagesAround, roomFor } from "@/lib/fit";
import { saveReturn } from "@/lib/return-to";

/** The last room each list measured (by its address), so a list drawn again starts at its size. */
const measured = new Map<string, number>();
/** Whether the page has loaded: the first render matches the server's, unmeasured. */
let loaded = false;

/**
 * The room the explorer's rows have (lib/fit.ts): from the first row's top
 * to the window's foot, less the page numbers' line. Measured before the
 * list paints, and again when the window's size changes.
 */
function useRoom(on: boolean, key: string) {
  const el = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<number | null>(() =>
    on && loaded ? (measured.get(key) ?? null) : null,
  );
  useLayoutEffect(() => {
    loaded = true;
    const box = el.current;
    if (!on || !box) return;
    const measure = () => {
      const first = box.querySelector("[data-fit-row]");
      if (!first || box.offsetParent === null) return;
      const next = roomFor(window.innerHeight, first.getBoundingClientRect().top);
      measured.set(key, next);
      setRoom((was) => (was === next ? was : next));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [on, key]);
  return { el, room };
}

/** The address with `param` set to page `p` (the first page has none). */
function withPage(href: string, param: string, p: number): string {
  const url = new URL(href, "http://x");
  if (p > 1) url.searchParams.set(param, String(p));
  else url.searchParams.delete(param);
  return `${url.pathname}${url.search}`;
}

/**
 * A list a page at a time, with its page numbers under it. Paging is here,
 * with no call; the page shows in the address (`param`), so a refresh, a
 * link and the way back keep it. `more` is the address of what comes after
 * the last page, when the server has more; a list read in parts numbers
 * its pages across them (`offset` pages came before these rows, `first` is
 * page 1's address, `moreFrom` the key the next read's first page goes in).
 *
 * `render` (the explorer's lists): a page is as many rows as fit the
 * window (`useRoom`), the first `tall` of them folders, and the page
 * numbers hold the window's last line whichever page shows, `foot` beside
 * them, so nothing moves between pages. `items`: a short list in a
 * section, `perPage` at a time.
 */
export function Paged({
  items,
  total,
  tall = 0,
  render,
  foot,
  moreFrom,
  start,
  perPage,
  param = "page",
  base,
  more = null,
  offset = 0,
  first,
  focus,
}: {
  /** A row to bring out (its index): the page that holds it shows. */
  focus?: number;
  /** The rows; or `total` and `render`. */
  items?: ReactNode[];
  total?: number;
  /** How many of the first rows are folders (two lines). */
  tall?: number;
  /** A page's rows, from `from` up to `to` (not included). */
  render?: (from: number, to: number) => ReactNode;
  /** On the page numbers' line, at its start: a folder's "Connected to". */
  foot?: ReactNode;
  moreFrom?: string;
  /** The list's own address, for each page's link. */
  base: string;
  /** The page to show first (1-based, of these rows); else the address's. */
  start?: number;
  perPage?: number;
  param?: string;
  more?: string | null;
  offset?: number;
  first?: string;
}) {
  const params = useSearchParams();
  // Rows under headings fit the window, unless the list has its own size of page (a section's short list).
  const fitting = Boolean(render) && perPage === undefined;
  const size = perPage ?? DEFAULT_ROWS;
  const { el: top, room } = useRoom(fitting, base);
  const length = items?.length ?? total ?? 0;
  const starts = fitting
    ? pageStarts(room, length, tall)
    : Array.from({ length: Math.max(1, Math.ceil(length / size)) }, (_, i) => i * size);
  const count = starts.length;
  const named = () => {
    const n = Number(params.get(param)) - offset;
    return start ?? (Number.isInteger(n) && n > 0 ? n : 1);
  };
  const [asked, setAsked] = useState(named);
  // Another list in this place (a new order, another kind): its own page, the first
  // unless the address names one.
  const [of, setOf] = useState(base);
  if (of !== base) {
    setOf(base);
    setAsked(named());
  }
  useEffect(() => {
    if (start !== undefined) setAsked(start);
  }, [start]);
  // A new size of window keeps the row that led the old page in view. The
  // first measure keeps the page's number: the address named it at this size.
  const [was, setWas] = useState({ starts, measured: room !== null });
  if (was.starts.join() !== starts.join()) {
    setWas({ starts, measured: room !== null });
    if (was.measured)
      setAsked(pageOfRow(was.starts[Math.min(asked, was.starts.length) - 1] ?? 0, starts));
  }
  // A row asked for by name: its page, once the window's size is known.
  const startsKey = starts.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `startsKey` stands for the pages
  useEffect(() => {
    if (focus !== undefined && focus >= 0) setAsked(pageOfRow(focus, starts));
  }, [focus, startsKey]);
  const page = Math.min(Math.max(1, asked), count);
  const from = starts[page - 1] ?? 0;
  const to = starts[page] ?? length;
  const here = withPage(base, param, page + offset);
  // The way back to this list comes back to this page (back-crumb.tsx).
  useEffect(() => {
    if (fitting) saveReturn(base, here);
  }, [fitting, base, here]);

  const go = (p: number) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setAsked(p);
    window.history.replaceState(null, "", withPage(window.location.href, param, p + offset));
  };
  const href = (p: number) => withPage(base, param, p + offset);
  const next =
    more && moreFrom
      ? `${more}${more.includes("?") ? "&" : "?"}${moreFrom}=${offset + count + 1}`
      : more;
  const paging = count > 1 || Boolean(more) || offset > 0;
  // Numbered across reads: pages of an earlier read, but the first, aren't linked.
  const numbers = pagesAround(page + offset, count + offset).reduce<(number | null)[]>((out, p) => {
    const linked = p !== null && (p > offset || (p === 1 && first !== undefined));
    if (linked) out.push(p);
    else if (out.at(-1) !== null) out.push(null);
    return out;
  }, []);

  return (
    <div
      ref={top}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      data-fit={fitting || undefined}
      data-measured={room !== null || undefined}
    >
      {render ? render(from, to) : <ItemGroup>{(items ?? []).slice(from, to)}</ItemGroup>}
      {(paging || foot) && (
        <div className="mt-auto flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-4">
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">{foot}</div>
          {paging && (
            <Pagination className="mx-0 w-auto">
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
                  next && (
                    <PaginationItem>
                      <PaginationNext href={next} navigate />
                    </PaginationItem>
                  )
                )}
              </PaginationContent>
            </Pagination>
          )}
        </div>
      )}
    </div>
  );
}
