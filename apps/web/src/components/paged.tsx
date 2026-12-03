"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  type KeyboardEvent,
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
import {
  DEFAULT_ROWS,
  FOOT_ROOM,
  type Heights,
  PAGER_ROOM,
  PHONE_ROW,
  pageKeeping,
  pageKey,
  pageOfRow,
  pageStarts,
  pagesAround,
  ROW,
  roomFor,
  TALL,
} from "@/lib/fit";
import { saveReturn } from "@/lib/return-to";

type Fit = { room: number; heights: Heights };

/** The last fit each list measured (by its address), so a list drawn again starts at its size. */
const measured = new Map<string, Fit>();
/** Whether the page has loaded: the first render matches the server's, unmeasured. */
let loaded = false;

/** How long a resize settles before the rows are measured again, in ms. */
const SETTLE = 100;

/** The tallest drawn row of a kind (`row`: a file's or a heading; `tall`: a folder's), or `or`. */
function tallest(box: HTMLElement, kind: "row" | "tall", or: number): number {
  let most = 0;
  for (const r of box.querySelectorAll<HTMLElement>(`[data-fit-row="${kind}"]`))
    most = Math.max(most, r.offsetHeight);
  return most || or;
}

/**
 * The room a list's rows have and their heights (lib/fit.ts). `window`
 * (the explorer's lists): from the first row's top to the pane's foot,
 * less the page numbers' row. `screen` (a table in a Settings section):
 * a screen of the pane, less what's over the rows in their section, so
 * the table and its heading fit once scrolled to. Measured before the
 * list paints, and again, settled, when the pane's size changes.
 */
function useRoom(mode: "window" | "screen" | null, key: string) {
  const el = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit | null>(() =>
    mode && loaded ? (measured.get(key) ?? null) : null,
  );
  useLayoutEffect(() => {
    loaded = true;
    const box = el.current;
    if (!mode || !box) return;
    const measure = () => {
      const first = box.querySelector("[data-fit-row]");
      if (!first || box.offsetParent === null) return;
      const phone = window.matchMedia("(width < 48rem)").matches;
      const heights = {
        row: tallest(box, "row", phone ? PHONE_ROW : ROW),
        tall: tallest(box, "tall", TALL),
      };
      const top = first.getBoundingClientRect().top;
      let room = roomFor(window.innerHeight, top);
      if (mode === "screen") {
        const pane = box.closest("main")?.getBoundingClientRect().top ?? 0;
        const over = top - (box.closest("section") ?? box).getBoundingClientRect().top;
        room = Math.max(0, Math.floor(window.innerHeight - pane - over - PAGER_ROOM - FOOT_ROOM));
      }
      const next = { room, heights };
      measured.set(key, next);
      setFit((was) =>
        was &&
        was.room === room &&
        was.heights.row === heights.row &&
        was.heights.tall === heights.tall
          ? was
          : next,
      );
    };
    measure();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, SETTLE);
    };
    const watch = new ResizeObserver(settle);
    watch.observe(document.documentElement);
    const pane = box.closest("main");
    if (pane) watch.observe(pane);
    window.addEventListener("resize", settle);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
      window.removeEventListener("resize", settle);
    };
  }, [mode, key]);
  return { el, fit };
}

/** A key pressed where it means something of its own: a field, a menu, a list box, a dialog. */
const ownKeys = (t: EventTarget) =>
  t instanceof HTMLElement &&
  (t.isContentEditable ||
    t.closest(
      "input, textarea, select, [role=menu], [role=listbox], [role=dialog], [role=slider]",
    ) !== null);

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
 * `render` (every list): a page is as many rows as fit the pane
 * (`useRoom`), the first `tall` of them folders, `headings` (History's
 * dates) rows too but never a page's last; the page numbers sit centred
 * on their own row at the pane's foot whichever page shows, `foot` at
 * its start, so nothing moves between pages, and they're gone when there
 * is one page. `screen` (a table in a Settings section): a screen of
 * rows. `perPage`: a fixed size of page instead. While focus is in the
 * list, Left and PageUp turn back a page, Right and PageDown on (the
 * SDK's Pagination has no keys of its own).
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
  headings,
  screen = false,
}: {
  /** A row to bring out (its index): the page that holds it shows. */
  focus?: number;
  /** Which rows are headings (History's dates): a heading never ends a page. */
  headings?: ReadonlySet<number>;
  /** A screen of rows, once scrolled to: a table in a Settings section, among others. */
  screen?: boolean;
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
  const router = useRouter();
  // Rows under headings fit the pane, unless the list has its own size of page.
  const fitting = Boolean(render) && perPage === undefined;
  const size = perPage ?? DEFAULT_ROWS;
  const { el: top, fit } = useRoom(fitting ? (screen ? "screen" : "window") : null, base);
  const room = fit?.room ?? null;
  const length = items?.length ?? total ?? 0;
  const starts = fitting
    ? pageStarts(room, length, tall, { headings, heights: fit?.heights })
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
    if (was.measured) setAsked(pageKeeping(asked, was.starts, starts));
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
  // The way back to this list comes back to this page (explorer.tsx CrumbLink).
  useEffect(() => {
    if (fitting) saveReturn(base, here);
  }, [fitting, base, here]);

  const next =
    more && moreFrom
      ? `${more}${more.includes("?") ? "&" : "?"}${moreFrom}=${offset + count + 1}`
      : more;
  // Pages are numbered across reads: `offset` pages came before these rows, and
  // the page after the last, when the server has more, is the next read.
  const getHref = (p: number) =>
    p <= offset ? (first ?? base) : p > offset + count ? (next ?? base) : withPage(base, param, p);
  // This read's pages turn in place, with no call; another read's are followed.
  const turn = (p: number, details: { cancel: () => void }) => {
    if (p <= offset || p > offset + count) return;
    details.cancel();
    setAsked(p - offset);
    window.history.replaceState(null, "", withPage(window.location.href, param, p));
  };
  const paging = count > 1 || Boolean(more) || offset > 0;
  const pageCount = offset + count + (next ? 1 : 0);
  // A key turned the page: focus stays in the list (its rows were redrawn).
  const keyed = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page is the reason to run
  useEffect(() => {
    if (keyed.current) top.current?.focus({ preventScroll: true });
    keyed.current = false;
  }, [page]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = pageKey(e.key);
    if (!paging || step === null || e.defaultPrevented || ownKeys(e.target)) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const p = page + offset + step;
    if (p < 1 || p > pageCount) return;
    e.preventDefault();
    keyed.current = true;
    if (p > offset && p <= offset + count) {
      setAsked(p - offset);
      window.history.replaceState(null, "", withPage(window.location.href, param, p));
    } else router.push(getHref(p));
  };
  // Numbered across reads: pages of an earlier read, but the first, aren't linked.
  const numbers = pagesAround(page + offset, count + offset).reduce<(number | null)[]>((out, p) => {
    const linked = p !== null && (p > offset || (p === 1 && first !== undefined));
    if (linked) out.push(p);
    else if (out.at(-1) !== null) out.push(null);
    return out;
  }, []);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keys turn pages while focus is on a row inside
    <div
      ref={top}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="flex min-h-0 min-w-0 flex-1 flex-col outline-none"
      data-fit={fitting || undefined}
      data-measured={room !== null || undefined}
    >
      {render ? render(from, to) : <ItemGroup>{(items ?? []).slice(from, to)}</ItemGroup>}
      {(paging || foot) && (
        // The pager's own row, pinned to the pane's foot: the numbers centred, `foot` at its start.
        <div
          data-slot="pager-row"
          className="mt-auto grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-end gap-x-4 pb-1"
        >
          <div className="min-w-0 truncate text-sm text-muted-foreground">{foot}</div>
          {paging ? (
            <Pagination
              className="mx-0 w-auto"
              page={page + offset}
              pageCount={pageCount}
              getHref={getHref}
              onPageChange={turn}
            >
              <PaginationContent>
                {page > 1 && (
                  <PaginationItem>
                    <PaginationPrevious />
                  </PaginationItem>
                )}
                {numbers.map((p, i) =>
                  p === null ? (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a gap has no other identity
                    <PaginationItem key={`gap-${i}`}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={p}>
                      <PaginationLink page={p} />
                    </PaginationItem>
                  ),
                )}
                {(page < count || next) && (
                  <PaginationItem>
                    <PaginationNext />
                  </PaginationItem>
                )}
              </PaginationContent>
            </Pagination>
          ) : (
            <div />
          )}
        </div>
      )}
    </div>
  );
}
