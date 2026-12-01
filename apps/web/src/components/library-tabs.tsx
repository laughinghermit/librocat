"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { TabLink } from "@/components/tab-link";
import { CONCEPTS, LIBRARY } from "@/lib/hrefs";
import { type LibraryTab, tabOf } from "@/lib/library-tabs";
import { saveReturn, takeRestore } from "@/lib/return-to";
import { cn } from "@/lib/utils";

export type { LibraryTab };

type Tabs = {
  current: LibraryTab;
  /** Switch to a tab in place: its rows are on the page already, or read first (`prepare`). */
  open: (tab: LibraryTab) => (e: React.MouseEvent<HTMLAnchorElement>) => void;
  /** The tab whose rows are on their way: the screen stays as it is meanwhile. */
  pending: LibraryTab | null;
  /** A tab whose rows aren't on the page (History): what to read before it shows. */
  prepare: (tab: LibraryTab, load: (() => Promise<void>) | null) => void;
};

const TabsContext = createContext<Tabs>({
  current: "concepts",
  open: () => () => {},
  pending: null,
  prepare: () => {},
});

/**
 * The Library's tabs, over its title row and its list alike. One call
 * (dashboard.ts library) brings three tabs' rows, so a tab switches in
 * place, asking nothing (History reads its own when first opened): the address follows (pushState, so Back returns),
 * the title, buttons and tab row stay where they are, and each tab comes
 * back as it was left (its page, its search, a concept open). Each tab is
 * still a link, to open in a new tab or after a refresh.
 */
export function LibraryTabs({
  landing,
  hrefs,
  children,
}: {
  landing: LibraryTab;
  /** Each tab's address, as this screen was read (its order kept). */
  hrefs: Record<LibraryTab, string>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const search = params.toString();
  const current = tabOf(pathname, params.get("tab"), landing);
  // Where each tab was last: a switch comes back to it.
  const last = useRef<Partial<Record<LibraryTab, string>>>({});
  // History's rows are read when it's first opened (its own call): the
  // screen stays on the tab it's on, a thin line under History, until
  // they're here, as a link keeps its page until the next is ready.
  const loaders = useRef<Partial<Record<LibraryTab, () => Promise<void>>>>({});
  const [pending, setPending] = useState<LibraryTab | null>(null);
  const prepare = useCallback((tab: LibraryTab, load: (() => Promise<void>) | null) => {
    if (load) loaders.current[tab] = load;
    else delete loaders.current[tab];
  }, []);

  // `/dashboard` names no tab: the one it opened on goes in the address, so
  // a decision's re-render (or a refresh) stays on it, even once nothing
  // waits any more.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on arrival only
  useEffect(() => {
    if (window.location.pathname !== LIBRARY || params.get("tab")) return;
    const url = new URL(hrefs[landing], window.location.href);
    for (const [k, v] of new URLSearchParams(window.location.search)) url.searchParams.set(k, v);
    // Once the router is up (its effects run after this one): it then takes
    // the new address as its own, and a decision re-renders that one.
    const later = setTimeout(() =>
      window.history.replaceState(null, "", `${url.pathname}${url.search}`),
    );
    return () => clearTimeout(later);
  }, []);

  useEffect(() => {
    // `/dashboard` itself names no tab: the tab's own address stands for it.
    if (pathname === LIBRARY && !params.get("tab")) return;
    last.current[current] = `${pathname}${search ? `?${search}` : ""}`;
    // And for a detail page's way back (back-link.tsx): this tab, as it is now.
    // A concept open in the list (its address in the bar) keeps the list as it was.
    if (!pathname.startsWith(`${CONCEPTS}/`)) saveReturn(current, { href: last.current[current] });
  }, [current, pathname, search, params]);

  const open = (tab: LibraryTab) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (tab === current) return;
    const go = () => window.history.pushState(null, "", last.current[tab] ?? hrefs[tab]);
    const load = loaders.current[tab];
    if (!load) return go();
    setPending(tab);
    load()
      .catch(() => {})
      .finally(() => {
        setPending(null);
        go();
      });
  };

  return (
    <TabsContext.Provider value={{ current, open, pending, prepare }}>
      {children}
    </TabsContext.Provider>
  );
}

/**
 * The tab row: each tab's name and how many it holds (History, the
 * library's changes, has no count); Needs you's count green while it waits.
 */
export function LibraryNav({
  hrefs,
  counts,
  waiting,
}: {
  hrefs: Record<LibraryTab, string>;
  counts: Record<Exclude<LibraryTab, "history">, string>;
  /** Whether something waits for this person (not a Reader's to decide): its count in green. */
  waiting: boolean;
}) {
  const { current, open, pending } = useContext(TabsContext);
  const tab = (t: LibraryTab, label: string) => (
    <TabLink href={hrefs[t]} current={current === t} onClick={open(t)} pending={pending === t}>
      {label}
      {t !== "history" && (
        <span
          className={cn(
            "font-normal tabular-nums",
            t === "needs" && waiting ? "text-primary" : "text-muted-foreground",
          )}
        >
          {counts[t]}
        </span>
      )}
    </TabLink>
  );
  return (
    // One row on a phone too: tighter tabs there, and, should the counts grow past
    // the screen, the row scrolls on its own (the page never does).
    <nav aria-label="Library" className="-mx-2 -my-1 flex overflow-x-auto py-1 no-scrollbar">
      {tab("needs", "Needs you")}
      {tab("concepts", "Concepts")}
      {tab("files", "Files")}
      {tab("history", "History")}
    </nav>
  );
}

/** A tab's rows: on the page whichever tab shows, hidden unless it's this one. */
export function LibraryPanel({ tab, children }: { tab: LibraryTab; children: ReactNode }) {
  const { current } = useContext(TabsContext);
  return (
    <div hidden={current !== tab} className="flex flex-col gap-section">
      {children}
    </div>
  );
}

/** Whether the screen shows this tab now (a toolbar's own search follows it). */
export const useLibraryTab = () => useContext(TabsContext).current;

/** Register what a tab reads before it first shows (History's rows). */
export const usePrepareTab = () => useContext(TabsContext).prepare;

type Typed = { typed: string; setTyped: (typed: string) => void };

const TypedContext = createContext<Typed>({ typed: "", setTyped: () => {} });

/**
 * A tab's search box and its list share what's typed: it narrows the rows
 * already here. It's remembered for the tab's way back (lib/return-to.ts):
 * back from a detail page, the search is as it was left.
 */
export function ListSearch({ tab, children }: { tab: LibraryTab; children: ReactNode }) {
  const [typed, setTyped] = useState("");
  useEffect(() => {
    const again = takeRestore(tab);
    if (again) setTyped(again);
  }, [tab]);
  useEffect(() => saveReturn(tab, { typed }), [tab, typed]);
  return <TypedContext.Provider value={{ typed, setTyped }}>{children}</TypedContext.Provider>;
}

/** What's typed in this tab's search box. */
export const useTyped = () => useContext(TypedContext);
