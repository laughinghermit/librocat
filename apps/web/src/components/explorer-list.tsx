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
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { openRow } from "@/app/dashboard/open-actions";
import { DetailPanel, type Panel } from "@/components/detail-panel";
import { useSetHere } from "@/components/explorer";
import { Paged } from "@/components/paged";
import {
  Grid,
  GridActions,
  GridCell,
  type GridCellKind,
  GridColumn,
  GridHead,
  GridName,
  GridOpens,
  GridRow,
} from "@/components/ui/grid";
import { useShortcut } from "@/components/ui/shortcut";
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
   * Its details open in the panel beside the list (detail-panel.tsx) instead of going to
   * `href`: a concept, a kept file (`file`), a Needs-you item decided on its row. `open`:
   * the list's address with this row open, which the address takes while it is. `spot`:
   * what the tree selects meanwhile. `panel`: what it shows, when the list already has it
   * (else read once, when the row opens).
   */
  expands?: {
    open: string;
    file?: boolean;
    spot?: { value: string; parent?: string };
    panel?: Panel;
  };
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

/** The row the address has open: its key in the list, and its panel as the server read it. */
export type Opened = { key: string; panel: Panel };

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
  // A folder's row ends in a chevron: it goes there. The others keep the room.
  const opens = rows.some((r) => r.icon === "folder");
  const { selected, panel, open, close } = usePanel(rows, opened);
  const title = selected ? (rows.find((r) => r.key === selected)?.name ?? "") : null;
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
        <GridRow
          key={r.key}
          data-row-key={r.key}
          tall={r.line !== undefined}
          menu={r.href ? { href: r.href, id: r.id } : undefined}
          focused={focus === r.key && selected === null}
          decides={Boolean(r.actions)}
          open={selected === r.key}
        >
          <GridName
            href={r.href || undefined}
            icon={r.media ?? ICONS[r.icon]}
            label={r.label}
            line={r.line}
            mark={r.mark}
            badge={r.badge}
            expanded={r.expands ? selected === r.key : undefined}
            onPress={
              r.expands
                ? (e) => {
                    // A plain press opens its panel; with a modifier the browser opens its address.
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    open(r);
                  }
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
          {opens && <GridOpens shown={r.icon === "folder"} />}
        </GridRow>
      ))}
      <DetailPanel title={title} panel={panel} onClose={close} />
    </Grid>
  );
}

/** What each row's panel showed, by its id, for the session: opening one again reads nothing. */
const read = new Map<string, Panel>();

const here = () => `${window.location.pathname}${window.location.search}`;

/**
 * The row whose details are open in the panel, and what it shows. One opens
 * by its press (read once by `openRow`, one counted call and no navigation,
 * then kept for the session) or by the address (`?open=<id>`, read with the
 * page); the address names it while it's open, so Back closes it, a reload
 * reopens it, and a link to a concept lands on it. Another row's press
 * swaps what the panel shows; J and K step to the next and the previous
 * row; Escape and Done close it, and focus goes back to its row.
 */
function usePanel(rows: ListRow[], opened: Opened | undefined) {
  const [selected, setSelected] = useState<string | null>(opened?.key ?? null);
  const [panel, setPanel] = useState<Panel | null>(opened?.panel ?? null);
  const setHere = useSetHere();
  // The address to go back to when it closes: the list's, as it was with nothing open.
  const closed = useRef<string | null>(null);
  const current = useRef(selected);
  current.current = selected;
  // The address changed (a link here, a decision made): its row is the open one.
  const was = useRef(opened?.key);
  useEffect(() => {
    if (was.current === opened?.key) {
      // The page was read again (a file being read, a decision made): what it says now.
      if (opened && current.current === opened.key) setPanel(opened.panel);
      return;
    }
    was.current = opened?.key;
    setSelected(opened?.key ?? null);
    setPanel(opened?.panel ?? null);
  }, [opened]);
  const show = useCallback(
    (r: ListRow) => {
      const x = r.expands;
      if (!x) return;
      setSelected(r.key);
      if (x.spot) setHere({ pathname: window.location.pathname, ...x.spot });
      const kept = x.panel ?? read.get(r.id);
      setPanel(kept ?? null);
      if (kept) return;
      openRow(r.id, x.file).then(
        (got) => {
          if (!got.settling) read.set(r.id, got);
          if (current.current === r.key) setPanel(got);
        },
        () => {
          if (current.current === r.key) setSelected(null);
          toast.error("That couldn't be opened. Try again.");
        },
      );
    },
    [setHere],
  );
  const open = useCallback(
    (r: ListRow) => {
      if (!r.expands) return;
      // One history entry while the panel is open, whichever rows it shows: Back closes it.
      if (current.current === null) {
        closed.current = here();
        window.history.pushState(null, "", r.expands.open);
      } else window.history.replaceState(null, "", r.expands.open);
      show(r);
    },
    [show],
  );
  const close = useCallback(() => {
    const key = current.current;
    if (key === null) return;
    setSelected(null);
    setPanel(null);
    setHere(null);
    // The address stops naming it: in place, nothing is read again.
    const back = closed.current ?? openless(here());
    closed.current = null;
    window.history.replaceState(null, "", back);
    // Focus goes back to the row it came from.
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(`[data-row-key="${CSS.escape(key)}"] a`)
        ?.focus({ preventScroll: true });
    });
  }, [setHere]);
  // Back and Forward over the entry this list pushed: the address says which row is open.
  useEffect(() => {
    const onPop = () => {
      const at = here();
      const row = rows.find((r) => r.expands?.open === at);
      if (row) return show(row);
      if (current.current === null) return;
      closed.current = null;
      setSelected(null);
      setPanel(null);
      setHere(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [rows, show, setHere]);
  // J and K: the next and the previous row that opens, with the panel open.
  const step = (by: 1 | -1) => () => {
    const list = rows.filter((r) => r.expands);
    const i = list.findIndex((r) => r.key === current.current);
    const next = list[i + by];
    if (i >= 0 && next) open(next);
  };
  const when = () => current.current !== null;
  // Escape closes it wherever focus is: beside the page, focus may still be in the list.
  useShortcut("escape", close, { when, description: "Close details" });
  useShortcut("j", step(1), { when, repeat: true, description: "Next row" });
  useShortcut("k", step(-1), { when, repeat: true, description: "Previous row" });
  return { selected, panel, open, close };
}

/** An address without the row it has open (`?open=`, `?item=`). */
function openless(href: string): string {
  const url = new URL(href, "https://librocat.invalid");
  url.searchParams.delete("open");
  url.searchParams.delete("item");
  return `${url.pathname}${url.search}`;
}
