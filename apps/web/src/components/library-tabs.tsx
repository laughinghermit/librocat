"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { TabLink } from "@/components/tab-link";
import { LIBRARY } from "@/lib/hrefs";
import { type LibraryTab, tabOf } from "@/lib/library-tabs";
import { cn } from "@/lib/utils";

export type { LibraryTab };

type Tabs = {
  current: LibraryTab;
  /** Switch to a tab in place: its rows are on the page already. */
  open: (tab: LibraryTab) => (e: React.MouseEvent<HTMLAnchorElement>) => void;
};

const TabsContext = createContext<Tabs>({ current: "concepts", open: () => () => {} });

/**
 * The Library's tabs, over its title row and its list alike. One call
 * (dashboard.ts library) brings all three tabs' rows, so a tab switches in
 * place, asking nothing: the address follows (pushState, so Back returns),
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
  }, [current, pathname, search, params]);

  const open = (tab: LibraryTab) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (tab === current) return;
    window.history.pushState(null, "", last.current[tab] ?? hrefs[tab]);
  };

  return <TabsContext.Provider value={{ current, open }}>{children}</TabsContext.Provider>;
}

/** The tab row: each tab's name and how many it holds; Needs you's count green while it waits. */
export function LibraryNav({
  hrefs,
  counts,
  waiting,
}: {
  hrefs: Record<LibraryTab, string>;
  counts: Record<LibraryTab, string>;
  /** Whether something waits for this person (not a Reader's to decide): its count in green. */
  waiting: boolean;
}) {
  const { current, open } = useContext(TabsContext);
  const tab = (t: LibraryTab, label: string) => (
    <TabLink href={hrefs[t]} current={current === t} onClick={open(t)}>
      {label}
      <span
        className={cn(
          "font-normal tabular-nums",
          t === "needs" && waiting ? "text-primary" : "text-muted-foreground",
        )}
      >
        {counts[t]}
      </span>
    </TabLink>
  );
  return (
    <nav aria-label="Library" className="flex flex-wrap gap-1">
      {tab("needs", "Needs you")}
      {tab("concepts", "Concepts")}
      {tab("files", "Files")}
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

type Typed = { typed: string; setTyped: (typed: string) => void };

const TypedContext = createContext<Typed>({ typed: "", setTyped: () => {} });

/** A tab's search box and its list share what's typed: it narrows the rows already here. */
export function ListSearch({ children }: { children: ReactNode }) {
  const [typed, setTyped] = useState("");
  return <TypedContext.Provider value={{ typed, setTyped }}>{children}</TypedContext.Provider>;
}

/** What's typed in this tab's search box. */
export const useTyped = () => useContext(TypedContext);
