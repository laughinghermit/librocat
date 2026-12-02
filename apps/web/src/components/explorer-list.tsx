"use client";

import { CircleHelp, FileText, Folder, GitPullRequest, History, Paperclip } from "lucide-react";
import type { ReactNode } from "react";
import { Paged } from "@/components/paged";
import {
  Grid,
  GridActions,
  GridCell,
  type GridCellKind,
  GridColumn,
  GridHead,
  GridName,
  GridRow,
} from "@/components/ui/grid";

const ICONS = {
  folder: <Folder />,
  concept: <FileText />,
  file: <Paperclip />,
  change: <GitPullRequest />,
  question: <CircleHelp />,
  revision: <History />,
} as const;

/** A row of the explorer's list: a folder (`line` set, two lines) or a file. */
export type ListRow = {
  key: string;
  /** Where the row opens; "" when the row is all there is (a Needs you item decided in place). */
  href: string;
  /** What "Copy id" copies. */
  id: string;
  icon: keyof typeof ICONS;
  name: string;
  /** How the row is read aloud and by a browser agent; else its name. */
  label?: string;
  /** A folder's count beside its name, and its one muted line: a row with a line is a folder's. */
  count?: string;
  line?: string;
  /** What its green dot says. */
  mark?: string;
  badge?: ReactNode;
  /** The cells after the name, one for each column after it; "" where the row has nothing to say. */
  cells: ReactNode[];
  /** In the `actions` column: the row's buttons (a row with none shows its cell there). */
  actions?: ReactNode;
};

/** A column: its name, what its cells hold (none: the name's own), and what pressing it orders the list by. */
export type ListColumn = {
  label: string;
  kind?: GridCellKind;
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
      focus={focus ? rows.findIndex((r) => r.key === focus) : undefined}
      render={(from, to) => (
        <>
          <ListRows head={head} rows={rows} from={from} to={to} focus={focus} />
          {to >= rows.length && under}
        </>
      )}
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
    .filter((c) => rows.some((r) => (c.kind === "actions" && r.actions) || !blank(r.cells[c.i])));
  return (
    <Grid>
      <GridHead>
        <GridColumn phone sort={head[0]?.sort}>
          {head[0]?.label}
        </GridColumn>
        {shown.map((c) => (
          <GridColumn key={c.label} kind={c.kind} phone={c.kind === "date"} sort={c.sort}>
            {c.label}
          </GridColumn>
        ))}
      </GridHead>
      {rows.slice(from, to).map((r) => (
        <GridRow
          key={r.key}
          tall={r.line !== undefined}
          menu={r.href ? { href: r.href, id: r.id } : undefined}
          focused={focus === r.key}
          decides={Boolean(r.actions)}
        >
          <GridName
            href={r.href || undefined}
            icon={ICONS[r.icon]}
            label={r.label}
            count={r.count}
            line={r.line}
            mark={r.mark}
            badge={r.badge}
          >
            {r.name}
          </GridName>
          {shown.map((c) =>
            c.kind === "actions" && r.actions ? (
              <GridActions key={c.label}>{r.actions}</GridActions>
            ) : (
              <GridCell key={c.label} kind={c.kind ?? "who"} phone={c.kind === "date"}>
                {r.cells[c.i]}
              </GridCell>
            ),
          )}
        </GridRow>
      ))}
    </Grid>
  );
}
