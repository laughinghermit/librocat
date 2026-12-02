"use client";

import { useSearchParams } from "next/navigation";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
import { DEFAULT_ROWS, PAGER_ROOM, pageOfRow, roomFor, rowsThatFit, usual } from "@/lib/fit";
import { pagesAround } from "@/lib/library-tabs";

/** What a list measured of its window: the room for rows and a row's height, in px. */
export type Fit = { room: number; row: number };

/** The last measure of each list (by `param`), so a list drawn again starts at its size. */
const measured = new Map<string, Fit>();
/** Whether the page has loaded: the first render matches the server's, unmeasured. */
let loaded = false;

/**
 * A Library list's fit (lib/fit.ts): the rows of its usual height that fit
 * between its top and the window's foot, the page numbers on the last
 * line. Measured before the list paints, again when the window's size
 * changes or the list first shows (a tab switched to); never because a row
 * opened, so the page under an open concept stays as it is.
 */
function useFit(on: boolean, param: string) {
  const el = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit | null>(() =>
    on && loaded ? (measured.get(param) ?? null) : null,
  );
  useLayoutEffect(() => {
    loaded = true;
    const box = el.current;
    if (!on || !box) return;
    let width = -1;
    const measure = () => {
      // A hidden tab's list has no size: it measures when it shows.
      if (box.offsetParent === null) return;
      width = box.clientWidth;
      const rows = [...box.querySelectorAll('[data-slot="library-row"] [data-slot="item"]')];
      const row = usual(rows.map((r) => r.getBoundingClientRect().height)) + 1;
      if (row <= 1) return;
      const room = roomFor(window.innerHeight, box.getBoundingClientRect().top + window.scrollY);
      measured.set(param, { room, row });
      setFit((was) => (was && was.room === room && was.row === row ? was : { room, row }));
    };
    measure();
    window.addEventListener("resize", measure);
    // Shown for the first time, or a new width (rows wrap differently): not a row opening.
    const seen = new ResizeObserver(() => {
      if (box.clientWidth !== width) measure();
    });
    seen.observe(box);
    return () => {
      window.removeEventListener("resize", measure);
      seen.disconnect();
    };
  }, [on, param]);
  return { el, fit };
}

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
 *
 * `fit`: a Library list. Its page is as many rows as fit the window
 * (`useFit`), not `perPage`, and its page numbers hold the window's last
 * line whichever page shows, so the page doesn't scroll and nothing moves
 * between pages.
 */
export function Paged({
  items,
  total,
  render,
  fit: fitting = false,
  moreFrom,
  start,
  perPage: fixed = DEFAULT_ROWS,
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
  /** A page's rows, from `from` up to `to` (not included); `fit`, the list's measure once it has one. */
  render?: (from: number, to: number, fit: Fit | null) => ReactNode;
  /** A Library list: as many rows a page as fit the window. */
  fit?: boolean;
  /** The address's key for the page `more`'s rows start at (`from`, `hfrom`), which this list counts. */
  moreFrom?: string;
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
  const { el: top, fit } = useFit(fitting, param);
  const perPage = fitting && fit ? rowsThatFit(fit.room, fit.row) : fixed;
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
  // A new size of window keeps the row that led the old page in view. The
  // first measure keeps the page's number instead: the address named it at
  // this window's size, not the server's ten.
  const [sized, setSized] = useState({ perPage, measured: Boolean(fit) });
  if (sized.perPage !== perPage || sized.measured !== Boolean(fit)) {
    setSized({ perPage, measured: Boolean(fit) });
    if (sized.measured) setAsked(pageOfRow((Math.max(1, asked) - 1) * sized.perPage, perPage));
  }
  const page = Math.min(Math.max(1, asked), count);
  const from = (page - 1) * perPage;
  const to = Math.min(from + perPage, length);

  const go = (p: number) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setAsked(p);
    window.history.replaceState(null, "", withPage(window.location.href, param, p + offset));
    // The new page starts where the list does, when that's above the screen.
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView();
  };
  const href = (p: number) => withPage(base, param, p + offset);

  const rows = render ? render(from, to, fit) : (items ?? []).slice(from, to);
  // The next read's pages go on from these.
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
      className="flex min-h-(--fit) scroll-mt-20 flex-col gap-4"
      data-fit={fitting || undefined}
      data-measured={(fitting && Boolean(fit)) || undefined}
      // The page numbers on the window's last line, on a short last page too.
      style={
        fitting && fit && paging
          ? ({ "--fit": `${fit.room + PAGER_ROOM}px` } as CSSProperties)
          : undefined
      }
    >
      {render ? (
        rows
      ) : gap === "none" ? (
        <ul className="flex flex-col border-t">{rows}</ul>
      ) : (
        <ItemGroup>{rows}</ItemGroup>
      )}
      {paging && (
        <Pagination className={fitting ? "mt-auto" : undefined}>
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
                  <PaginationNext href={next} text={moreLabel} navigate />
                </PaginationItem>
              )
            )}
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}
