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
import { Fragment, type ReactNode } from "react";
import { cameFromRow, useCameFrom } from "@/components/came-from";
import { useLibraryDialogs } from "@/components/library-dialogs";
import { Paged } from "@/components/paged";
import {
  Grid,
  GridActions,
  GridCell,
  type GridCellKind,
  GridColumn,
  GridGroup,
  GridHead,
  GridName,
  type GridNarrow,
  GridRow,
} from "@/components/ui/grid";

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
  /** A file's one sentence, beside its name on the row's one line (Needs you): never with `line`. */
  gist?: string;
  badge?: ReactNode;
  /** A folder's path: its right-click menu offers Request a change on it. */
  request?: string;
  /** The cells after the name, one for each column after it; "" where the row has nothing to say. */
  cells: ReactNode[];
  /** In the `actions` column: the row's buttons (a row with none shows its cell there). */
  actions?: ReactNode;
  /** Not a row of its own: a heading over the rows after it (History's dates), its `name` the words. */
  heading?: boolean;
};

/** A column: its name, what its cells hold (none: the name's own), and what pressing it orders the list by. */
export type ListColumn = {
  label: string;
  kind?: GridCellKind;
  /** A phone keeps this column too (a date always stays). */
  phone?: boolean;
  /** Below this width the column gives way, before the phone's own cut. */
  narrow?: GridNarrow;
  /** Shown even when no row of this page fills it (Needs you, while something on another page waits). */
  keep?: boolean;
  sort?: { href: string; direction: "ascending" | "descending" | null };
};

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
}: {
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
  // The row asked for by the address (`?item=`), else the one the person came back from.
  const cameFrom = useCameFrom();
  const marked = focus ?? cameFromRow(rows, cameFrom);
  const tall = rows.filter((r) => r.line !== undefined).length;
  const headings = new Set(rows.flatMap((r, i) => (r.heading ? [i] : [])));
  return (
    <Paged
      total={rows.length}
      tall={tall}
      headings={headings.size > 0 ? headings : undefined}
      base={base}
      more={more}
      offset={offset}
      first={first}
      moreFrom={moreFrom}
      foot={foot}
      focus={marked ? rows.findIndex((r) => r.key === marked) : undefined}
      render={(from, to) => (
        <>
          <ListRows key="rows" head={head} rows={rows} from={from} to={to} focus={marked} />
          {/* Alone in a keyed fragment: what the server made may still be on its way when this
              renders, and React then asks a keyless child of a list for its key. */}
          {to >= rows.length && <Fragment key="under">{under}</Fragment>}
        </>
      )}
    />
  );
}

/**
 * A table in a section of a page (Settings › Team's members, agents and
 * invites): the explorer's rows under their headings, a screen of them at
 * a time (the table and its section's heading fit the pane once scrolled
 * to), the page's number in the address as `param`.
 */
export function ShortList({
  head,
  rows,
  base,
  param,
  start,
}: {
  head: ListColumn[];
  rows: ListRow[];
  base: string;
  param?: string;
  start?: number;
}) {
  return (
    <Paged
      total={rows.length}
      base={base}
      screen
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
}: {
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
    .filter(
      (c) =>
        c.keep ||
        rows.some(
          (r) =>
            ((c.kind === "actions" || c.kind === "decide") && r.actions) || !blank(r.cells[c.i]),
        ),
    );
  const dialogs = useLibraryDialogs();
  return (
    <Grid onRequest={dialogs ? (dir) => dialogs.requestChange({ dir }) : undefined}>
      <GridHead>
        <GridColumn phone sort={head[0]?.sort} media={rows.some((r) => r.media)}>
          {head[0]?.label}
        </GridColumn>
        {shown.map((c) => (
          <GridColumn
            key={c.label}
            kind={c.kind}
            phone={c.phone ?? c.kind === "date"}
            narrow={c.narrow}
            sort={c.sort}
          >
            {c.label}
          </GridColumn>
        ))}
      </GridHead>
      {rows.slice(from, to).map((r) =>
        r.heading ? (
          <GridGroup key={r.key}>{r.name}</GridGroup>
        ) : (
          <GridRow
            key={r.key}
            data-row-key={r.key}
            tall={r.line !== undefined}
            menu={
              r.href
                ? { href: r.href, id: r.id, ...(r.request ? { request: r.request } : {}) }
                : undefined
            }
            focused={focus === r.key}
            decides={Boolean(r.actions)}
          >
            <GridName
              href={r.href || undefined}
              icon={r.media ?? ICONS[r.icon]}
              label={r.label}
              line={r.line}
              gist={r.gist}
              badge={r.badge}
            >
              {r.name}
            </GridName>
            {shown.map((c) =>
              (c.kind === "actions" || c.kind === "decide") && r.actions ? (
                <GridActions key={c.label} kind={c.kind}>
                  {r.actions}
                </GridActions>
              ) : (
                <GridCell
                  key={c.label}
                  kind={c.kind ?? "who"}
                  phone={c.phone ?? c.kind === "date"}
                  narrow={c.narrow}
                >
                  {r.cells[c.i]}
                </GridCell>
              ),
            )}
          </GridRow>
        ),
      )}
    </Grid>
  );
}
