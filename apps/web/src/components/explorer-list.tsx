"use client";

import {
  Bot,
  CircleHelp,
  FileText,
  Folder,
  GitPullRequest,
  History,
  Paperclip,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { openRow } from "@/app/dashboard/open-actions";
import { useSetHere } from "@/components/explorer";
import { Paged } from "@/components/paged";
import {
  Grid,
  GridActions,
  GridCell,
  type GridCellKind,
  GridColumn,
  GridExpanded,
  GridHead,
  GridName,
  GridOpens,
  GridRow,
} from "@/components/ui/grid";
import { Spinner } from "@/components/ui/spinner";
import { openHref } from "@/lib/explorer";
import { toast } from "@/lib/toast";

const ICONS = {
  folder: <Folder />,
  concept: <FileText />,
  file: <Paperclip />,
  change: <GitPullRequest />,
  question: <CircleHelp />,
  revision: <History />,
  agent: <Bot />,
} as const;

/** A row of the explorer's list: a folder (`line` set, two lines) or a file. */
export type ListRow = {
  key: string;
  /** Where the row opens; "" when the row is all there is (a Needs you item decided in place). */
  href: string;
  /** What "Copy id" copies. */
  id: string;
  icon: keyof typeof ICONS;
  /** In the icon's place: a person's avatar (Settings › Team). */
  media?: ReactNode;
  name: string;
  /** How the row is read aloud and by a browser agent; else its name. */
  label?: string;
  /** A folder's one muted line under its name: a row with a line is a folder's. */
  line?: string;
  /** What its green dot says. */
  mark?: string;
  badge?: ReactNode;
  /** The cells after the name, one for each column after it; "" where the row has nothing to say. */
  cells: ReactNode[];
  /**
   * A document: its row opens in place, under itself (a press; a double press, or a press
   * with Ctrl or ⌘, follows `href` to its page). `open`: the list's address with this row
   * open (`?open=`), which the address takes while it is.
   */
  expands?: { open: string; file?: boolean; spot?: { value: string; parent?: string } };
  /** In the `actions` column: the row's buttons (a row with none shows its cell there). */
  actions?: ReactNode;
};

/** A column: its name, what its cells hold (none: the name's own), and what pressing it orders the list by. */
export type ListColumn = {
  label: string;
  kind?: GridCellKind;
  /** A phone keeps this column too (a date always stays). */
  phone?: boolean;
  sort?: { href: string; direction: "ascending" | "descending" | null };
};

/** A row open in place: its key in the list, and what shows under it. */
export type Opened = { key: string; content: ReactNode };

const blank = (cell: ReactNode) => cell === "" || cell === null || cell === undefined;

/**
 * The explorer's list (ui/grid.tsx), a window's worth at a time
 * (paged.tsx): folders first, then files. A column no row of the list has
 * anything for isn't shown, so a list of folders alone has no dead
 * columns; a phone keeps the name and the date. `foot` sits on the page
 * numbers' line; `under`, straight under the last row.
 */
export function ExplorerList({
  head,
  rows,
  base,
  more = null,
  offset = 0,
  first,
  moreFrom,
  foot,
  under,
  focus,
  opened,
}: {
  /** The row the address has open (`?open=`), with what it shows, as the server read it. */
  opened?: Opened;
  /** The key of a row to bring out: its page shows, and it's marked. */
  focus?: string;
  /** The name's column first. */
  head: ListColumn[];
  rows: ListRow[];
  base: string;
  more?: string | null;
  offset?: number;
  first?: string;
  moreFrom?: string;
  foot?: ReactNode;
  under?: ReactNode;
}) {
  const tall = rows.filter((r) => r.line !== undefined).length;
  return (
    <Paged
      total={rows.length}
      tall={tall}
      base={base}
      more={more}
      offset={offset}
      first={first}
      moreFrom={moreFrom}
      foot={foot}
      focus={
        (focus ?? opened?.key) ? rows.findIndex((r) => r.key === (focus ?? opened?.key)) : undefined
      }
      render={(from, to) => (
        <>
          {/* A list's open rows are its own: another folder starts with none. */}
          <ListRows
            key={base}
            head={head}
            rows={rows}
            from={from}
            to={to}
            focus={focus}
            opened={opened}
          />
          {to >= rows.length && under}
        </>
      )}
    />
  );
}

/**
 * A short list in a section of a page (Settings › Team's members, agents
 * and invites): the explorer's rows under their headings, `perPage` at a
 * time, the page's number in the address as `param`.
 */
export function ShortList({
  head,
  rows,
  base,
  perPage,
  param,
  start,
}: {
  head: ListColumn[];
  rows: ListRow[];
  base: string;
  perPage: number;
  param?: string;
  start?: number;
}) {
  return (
    <Paged
      total={rows.length}
      base={base}
      perPage={perPage}
      param={param}
      start={start}
      render={(from, to) => <ListRows head={head} rows={rows} from={from} to={to} />}
    />
  );
}

/** The list's rows `from` to `to` under their headings: a column no row of the whole list fills is left out. */
export function ListRows({
  head,
  rows,
  from = 0,
  to = rows.length,
  focus,
  opened,
}: {
  opened?: Opened;
  focus?: string;
  head: ListColumn[];
  rows: ListRow[];
  from?: number;
  to?: number;
}) {
  // The columns after the name that some row fills (its buttons count).
  const shown = head
    .slice(1)
    .map((c, i) => ({ ...c, i }))
    .filter((c) => rows.some((r) => (c.kind === "actions" && r.actions) || !blank(r.cells[c.i])));
  // A folder's row ends in a chevron right: it goes there. A document's, in a chevron
  // down: it opens here. The others keep the room.
  const opens = rows.some((r) => r.icon === "folder" || r.expands);
  const router = useRouter();
  const { shown: open, toggle } = useOpenRows(opened);
  return (
    <Grid>
      <GridHead>
        <GridColumn phone sort={head[0]?.sort} media={rows.some((r) => r.media)}>
          {head[0]?.label}
        </GridColumn>
        {shown.map((c) => (
          <GridColumn
            key={c.label}
            kind={c.kind}
            phone={c.phone ?? c.kind === "date"}
            sort={c.sort}
          >
            {c.label}
          </GridColumn>
        ))}
        {opens && <GridOpens />}
      </GridHead>
      {rows.slice(from, to).map((r) => (
        <Fragment key={r.key}>
          <GridRow
            tall={r.line !== undefined}
            menu={r.href ? { href: r.href, id: r.id } : undefined}
            focused={focus === r.key}
            decides={Boolean(r.actions)}
            open={r.key in open}
          >
            <GridName
              href={r.href || undefined}
              icon={r.media ?? ICONS[r.icon]}
              label={r.label}
              line={r.line}
              mark={r.mark}
              badge={r.badge}
              expanded={r.expands ? r.key in open : undefined}
              onPress={
                r.expands
                  ? (e) => {
                      // A plain press opens it here; with a modifier the browser opens its page.
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      // Enter follows the link to its page (Space opens it here).
                      if (e.detail === 0) return;
                      e.preventDefault();
                      // The second press of a double one goes to its page: leave the row as it is.
                      if (e.detail > 1) return;
                      toggle(r.key, r.id, r.expands?.open ?? "", r.expands?.file, r.expands?.spot);
                    }
                  : undefined
              }
              onOpen={r.expands ? () => router.push(r.href) : undefined}
              onSpace={
                r.expands
                  ? () =>
                      toggle(r.key, r.id, r.expands?.open ?? "", r.expands?.file, r.expands?.spot)
                  : undefined
              }
            >
              {r.name}
            </GridName>
            {shown.map((c) =>
              c.kind === "actions" && r.actions ? (
                <GridActions key={c.label}>{r.actions}</GridActions>
              ) : (
                <GridCell key={c.label} kind={c.kind ?? "who"} phone={c.phone ?? c.kind === "date"}>
                  {r.cells[c.i]}
                </GridCell>
              ),
            )}
            {opens && (
              <GridOpens
                shown={r.icon === "folder"}
                expands={r.expands ? (r.key in open ? "open" : "closed") : undefined}
              />
            )}
          </GridRow>
          {r.key in open && <GridExpanded>{open[r.key]}</GridExpanded>}
        </Fragment>
      ))}
    </Grid>
  );
}

/** What each row showed, by its id, for the session: opening one again reads nothing. */
const read = new Map<string, ReactNode>();

/**
 * The rows open in place, and what each shows. One opens by its press
 * (read once by `openRow`, one counted call and no navigation, then kept
 * for the session) or by the address (`?open=<id>`, read with the page);
 * the address names the last one opened, so Back closes it and a link to
 * a small document lands on its row. Several may be open; Escape closes
 * the one last opened.
 */
function useOpenRows(opened: Opened | undefined) {
  const [shown, setShown] = useState<Record<string, ReactNode>>(
    opened ? { [opened.key]: opened.content } : {},
  );
  const setHere = useSetHere();
  const last = useRef<string | null>(opened?.key ?? null);
  // The address changed (a link here): its row is the open one.
  const was = useRef(opened?.key);
  useEffect(() => {
    if (was.current === opened?.key) return;
    const before = was.current;
    was.current = opened?.key;
    setShown((s) => {
      const next = { ...s };
      if (before && !opened) delete next[before];
      if (opened) next[opened.key] = opened.content;
      return next;
    });
    last.current = opened?.key ?? null;
  }, [opened]);
  // Back and Forward over the entries this list pushed: the address says which row is open.
  useEffect(() => {
    const onPop = () => {
      const id = new URLSearchParams(window.location.search).get("open");
      setShown((s) => {
        if (id === null) return {};
        const kept = Object.entries(s).filter(([key]) => key === id);
        const again = read.get(id);
        return kept.length > 0 ? Object.fromEntries(kept) : again ? { [id]: again } : {};
      });
      last.current = id;
      if (id === null) setHere(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [setHere]);
  const close = useCallback(
    (key: string) => {
      setShown((s) => {
        const { [key]: _, ...rest } = s;
        return rest;
      });
      if (last.current === key) {
        last.current = null;
        // The address stops naming it: in place, nothing is read again.
        window.history.replaceState(null, "", openHref(window.location.href, null));
        // The tree's selection goes back to the folder.
        setHere(null);
      }
    },
    [setHere],
  );
  const toggle = useCallback(
    (
      key: string,
      id: string,
      href: string,
      file = false,
      spot?: { value: string; parent?: string },
    ) => {
      if (key in shown) return close(key);
      last.current = key;
      if (href) window.history.pushState(null, "", href);
      // The tree's selection follows: the open row's file, in its folder.
      if (spot) setHere({ pathname: window.location.pathname, ...spot });
      const kept = read.get(id);
      if (kept) return setShown((s) => ({ ...s, [key]: kept }));
      setShown((s) => ({ ...s, [key]: <Spinner /> }));
      openRow(id, file).then(
        (content) => {
          read.set(id, content);
          setShown((s) => (key in s ? { ...s, [key]: content } : s));
        },
        () => {
          close(key);
          toast.error("That couldn't be opened. Try again.");
        },
      );
    },
    [shown, close, setHere],
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !last.current || e.defaultPrevented) return;
      // A dialog or a menu over the list takes its own Escape.
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      close(last.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);
  return { shown, toggle };
}
