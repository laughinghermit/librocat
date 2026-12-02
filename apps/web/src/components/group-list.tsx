"use client";

import { ChevronRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Stamp } from "@/components/library-list";
import { LinkPending } from "@/components/link-pending";
import { Paged } from "@/components/paged";
import { Item, ItemEntry, ItemEntryTitle, ItemMeta } from "@/components/ui/item";
import { NavLink } from "@/components/ui/nav-link";
import { agentMark, type ControlId } from "@/lib/agent-policy";
import { withGroup } from "@/lib/groups";
import { cn, quiet } from "@/lib/utils";

/**
 * One group of a Library tab, as its row says it: a shelf, a kind of file,
 * a day, what the person is asked to do.
 */
export type GroupLine = {
  key: string;
  /** Its name: "deploys", "PDFs", "Yesterday", "Confirm". */
  label: string;
  /** How many it holds, in words: "12 concepts". */
  count: string;
  /** When one of its rows last changed. */
  at?: number;
  /** Where it opens: its own address. */
  href: string;
  /** How many of its rows wait for the person, and Needs you filtered to them (Concepts' shelves). */
  needs?: { count: number; href: string };
};

/**
 * A tab's groups, one line each (docs/design.md, "Each tab groups by what
 * fits it"): the group's name, how many rows it holds and when one last
 * changed. A row opens its group in place, under a breadcrumb (`Crumb`).
 * `onOpen`: the rows are on the page already, so it opens with no request
 * (the address follows); without it the row is a link, one request. They
 * page as every Library list does, to fit the window.
 */
export function GroupList({
  groups,
  control,
  onOpen,
  base,
  param = "gpage",
  more = null,
  moreFrom,
  offset,
  first,
}: {
  groups: GroupLine[];
  /** The rows' id for the agent bridge (lib/agent-policy.ts). */
  control: ControlId;
  onOpen?: (key: string) => void;
  /** The list's own address, and its page's key in it. */
  base: string;
  param?: string;
  /** A list read in parts (History): the next read, and how its pages are numbered. */
  more?: string | null;
  moreFrom?: string;
  offset?: number;
  first?: string;
}) {
  // One width for the counts that need the person, so the times before them line up.
  const needy = groups.some((g) => g.needs);
  return (
    <Paged
      base={base}
      param={param}
      fit
      total={groups.length}
      more={more}
      moreFrom={moreFrom}
      offset={offset}
      first={first}
      render={(from, to) => (
        <ul className="flex flex-col border-t">
          {groups.slice(from, to).map((g) => (
            <li key={g.key} data-slot="library-row" className="relative flex items-center border-b">
              <Item
                variant="row"
                size="sm"
                className="min-w-0 flex-1"
                render={
                  <NavLink
                    href={g.href}
                    prefetch={false}
                    onClick={
                      onOpen &&
                      ((e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
                          return;
                        e.preventDefault();
                        onOpen(g.key);
                      })
                    }
                    {...agentMark(control)}
                  />
                }
              >
                <span className="flex w-full min-w-0 items-center gap-4">
                  <ItemEntry className="flex-1">
                    <ItemEntryTitle className="min-w-0 break-words">{g.label}</ItemEntryTitle>
                  </ItemEntry>
                  <ItemMeta
                    when={
                      <>
                        <span>{g.count}</span>
                        {g.at !== undefined && (
                          <span className="w-20 text-right">
                            <Stamp at={g.at} />
                          </span>
                        )}
                      </>
                    }
                  />
                </span>
                <LinkPending />
              </Item>
              {needy && (
                <span className="flex w-24 shrink-0 justify-end text-sm">
                  {g.needs && (
                    <NavLink
                      href={g.needs.href}
                      prefetch={false}
                      aria-label={`${g.needs.count} in ${g.label} ${g.needs.count === 1 ? "needs" : "need"} you`}
                      className={cn(quiet, "relative hit-area whitespace-nowrap hover:underline")}
                    >
                      {g.needs.count.toLocaleString("en-US")}{" "}
                      {g.needs.count === 1 ? "needs" : "need"} you
                    </NavLink>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    />
  );
}

/**
 * Where an open group is: "Shelves › deploys", "Kinds › PDFs", the first
 * one click back to the groups. `onBack`: back with no request (the groups
 * are on the page).
 */
export function Crumb({
  root,
  href,
  onBack,
  label,
  count,
  name,
  control,
  children,
}: {
  /** The groups' word: "Shelves", "Kinds", "Days", "All". */
  root: string;
  /** The groups' address. */
  href: string;
  onBack?: () => void;
  /** The open group's name, and how many it holds. */
  label: string;
  count?: string;
  /** The nav's name: "Shelf", "Group". */
  name: string;
  control: ControlId;
  /** What acts on the whole group, on the breadcrumb's line (Needs you's Approve all). */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <nav aria-label={name} className="flex min-w-0 items-center gap-1.5 text-sm">
        <NavLink
          href={href}
          prefetch={false}
          className={quiet}
          onClick={
            onBack &&
            ((e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onBack();
            })
          }
          {...agentMark(control)}
        >
          {root}
        </NavLink>
        <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        <span aria-current="page" className="min-w-0 truncate font-medium">
          {label}
        </span>
        {count !== undefined && (
          <span className="shrink-0 text-muted-foreground tabular-nums">{count}</span>
        )}
      </nav>
      {children}
    </div>
  );
}

/**
 * The group a tab has open, in the address (`?group=`), for a tab whose
 * rows are on the page (Needs you, Files, History): opening and going back
 * ask nothing, and Back returns. A key the tab doesn't have is none (the
 * tabs share the address).
 */
export function useGroup(keys: string[]) {
  const named = useSearchParams().get("group");
  const here = () => `${window.location.pathname}${window.location.search}`;
  return {
    open: named !== null && keys.includes(named) ? named : null,
    hrefOf: (base: string, key: string | null) => withGroup(base, key),
    go: (key: string | null) => window.history.pushState(null, "", withGroup(here(), key)),
  };
}
