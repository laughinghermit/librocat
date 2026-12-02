"use client";

import { createContext, type ReactNode, useContext } from "react";
import { useViewerZone } from "@/components/local-date";
import type { Fit } from "@/components/paged";
import { ItemEntry, ItemEntryTitle, ItemGroupLabel, ItemMeta } from "@/components/ui/item";
import { Who } from "@/components/who";
import { headingsFit } from "@/lib/fit";
import { byDay, groupOf, plainStampOf, stampOf } from "@/lib/timeline";

/** Whether the rows sit under day headings (a stamp is then a time under Today and Yesterday). */
const Headed = createContext(false);

/**
 * A row's moment, in the viewer's zone. Under day headings: its time under
 * Today and Yesterday, its date under the headings before. With none over
 * it, the row says its own day: "2:14 pm" today, "Yesterday", then a date.
 */
export function Stamp({ at }: { at: number }) {
  const zone = useViewerZone();
  const headed = useContext(Headed);
  const now = Date.now();
  return (
    <time dateTime={new Date(at).toISOString()} className="whitespace-nowrap">
      {headed ? stampOf(at, groupOf(at, now, zone).recent, now, zone) : plainStampOf(at, now, zone)}
    </time>
  );
}

/**
 * The one row of the Library's four tabs (Needs you, Concepts, Files,
 * History; docs/design.md): on the left its title in the book face with
 * its badge and one muted line under it; on the right who and when, quiet,
 * on the row's centre line, the line its buttons sit on too (who goes under
 * the line on a phone). Every tab fills the same slots, so its rows are one
 * height: a row always has its line. Who is a name, or the part of an
 * email before its @ (`Who`). The tab's own row (a link, a row that opens,
 * a row with buttons) holds it.
 */
export function RowText({
  title,
  badges,
  who,
  aside,
  when,
  line,
}: {
  title: ReactNode;
  badges?: ReactNode;
  /** Who wrote, added or changed it, in words: "Maya, Claude Code". */
  who?: string | null;
  /** A quiet word beside who, where there's room for it (not on a phone): a Needs you row's shelf. */
  aside?: string | null;
  /** When it happened (ms): its stamp on the right. */
  when?: number;
  line?: ReactNode;
}) {
  return (
    <div data-slot="row-text" className="flex w-full min-w-0 items-center gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <ItemEntry>
          <ItemEntryTitle className="min-w-0 break-words">{title}</ItemEntryTitle>
          {badges}
        </ItemEntry>
        {line && <p className="line-clamp-1 text-sm text-muted-foreground">{line}</p>}
        {/* On a phone, who moves under the line (ItemMeta keeps only when). */}
        {who && (
          <p className="line-clamp-1 text-sm text-muted-foreground sm:hidden">
            <Who>{who}</Who>
          </p>
        )}
      </div>
      <ItemMeta
        who={
          who || aside ? (
            <>
              {who && <Who>{who}</Who>}
              {who && aside && " · "}
              {aside}
            </>
          ) : undefined
        }
        when={when === undefined ? undefined : <Stamp at={when} />}
      />
    </div>
  );
}

/**
 * A tab's rows under hairlines, each row's day on the row. `headings`: a
 * short list that isn't filtered keeps the timeline's headings (Today,
 * Yesterday, Earlier this week, a month) over its rows, while they cost no
 * row: the whole list is one page and still fits the window with them
 * (`fit`, the list's measure; lib/fit.ts). `at` is a row's moment, or none
 * (a search's best matches).
 */
export function DayGroups<T>({
  rows,
  at,
  rowKey,
  row,
  headings = false,
  fit = null,
}: {
  rows: T[];
  at: (row: T) => number | undefined;
  rowKey: (row: T) => string;
  row: (row: T) => ReactNode;
  /** Whether the list may show day headings: one page of it, unfiltered. */
  headings?: boolean;
  fit?: Fit | null;
}) {
  const zone = useViewerZone();
  const days = headings ? byDay(rows, at, Date.now(), zone) : [];
  const headed =
    days.some((g) => g.day) &&
    headingsFit(fit?.room ?? null, fit?.row ?? null, rows.length, days.length);
  const groups = headed ? days : [{ day: null, rows }];
  return (
    <Headed.Provider value={headed}>
      <div className="flex flex-col gap-section">
        {groups.map((g) => (
          <section key={`${g.day}:${rowKey(g.rows[0] as T)}`} className="flex flex-col">
            {g.day && <ItemGroupLabel>{g.day}</ItemGroupLabel>}
            <ul className="flex flex-col border-t">
              {g.rows.map((r) => (
                <li key={rowKey(r)} data-slot="library-row" className="relative border-b">
                  {row(r)}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Headed.Provider>
  );
}
