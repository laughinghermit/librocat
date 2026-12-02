"use client";

import {
  Calendar,
  CircleHelp,
  FileText,
  Folder,
  GitPullRequest,
  History,
  Inbox,
  Paperclip,
} from "lucide-react";
import type { ReactNode } from "react";
import { Paged } from "@/components/paged";
import {
  Grid,
  GridActions,
  GridCell,
  GridColumn,
  type GridColumns,
  GridHead,
  GridName,
  GridRow,
} from "@/components/ui/grid";

const ICONS = {
  folder: <Folder />,
  concept: <FileText />,
  file: <Paperclip />,
  group: <Inbox />,
  change: <GitPullRequest />,
  question: <CircleHelp />,
  day: <Calendar />,
  revision: <History />,
} as const;

/** A row of the explorer's list: a folder (`line` set, two lines) or a file. */
export type ListRow = {
  key: string;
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
  /** The cells after the name, one for each of the set's columns. */
  cells: ReactNode[];
  /** In place of the last cell: the row's buttons. */
  actions?: ReactNode;
};

/** A column's name, and what pressing it orders the list by. */
export type ListColumn = {
  label: string;
  sort?: { href: string; direction: "ascending" | "descending" | null };
};

/** Of each set's columns after the name, the one a phone keeps: the date. */
const PHONE: Record<GridColumns, number> = {
  concepts: 0,
  files: 1,
  needs: 1,
  search: 1,
  history: 0,
};

/**
 * The explorer's list (ui/grid.tsx), a window's worth at a time
 * (paged.tsx): folders first, then files, every root's rows in the same
 * columns. `foot` sits on the page numbers' line.
 */
export function ExplorerList({
  columns,
  head,
  rows,
  base,
  more = null,
  offset = 0,
  first,
  moreFrom,
  foot,
}: {
  columns: GridColumns;
  /** The name's column first. */
  head: ListColumn[];
  rows: ListRow[];
  base: string;
  more?: string | null;
  offset?: number;
  first?: string;
  moreFrom?: string;
  foot?: ReactNode;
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
      render={(from, to) => (
        <Grid columns={columns}>
          <GridHead>
            {head.map((c, i) => (
              <GridColumn key={c.label} phone={i === 0 || i - 1 === PHONE[columns]} sort={c.sort}>
                {c.label}
              </GridColumn>
            ))}
          </GridHead>
          {rows.slice(from, to).map((r) => (
            <GridRow key={r.key} tall={r.line !== undefined} menu={{ href: r.href, id: r.id }}>
              <GridName
                href={r.href}
                icon={ICONS[r.icon]}
                label={r.label}
                count={r.count}
                line={r.line}
                mark={r.mark}
                badge={r.badge}
              >
                {r.name}
              </GridName>
              {r.cells.map((cell, i) =>
                r.actions && i === r.cells.length - 1 ? (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a cell is its column
                  <GridActions key={i}>{r.actions}</GridActions>
                ) : (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a cell is its column
                  <GridCell key={i} phone={i === PHONE[columns]}>
                    {cell}
                  </GridCell>
                ),
              )}
            </GridRow>
          ))}
        </Grid>
      )}
    />
  );
}
