"use client";

import type { ReactNode } from "react";
import { useViewerZone } from "@/components/local-date";
import { ItemEntry, ItemEntryTitle, ItemGroupLabel, ItemMeta } from "@/components/ui/item";
import { Who } from "@/components/who";
import { byDay, groupOf, stampOf } from "@/lib/timeline";

/**
 * A row's moment as the timeline says it, in the viewer's zone: its time
 * under Today and Yesterday, its date under the headings before.
 */
export function Stamp({ at }: { at: number }) {
  const zone = useViewerZone();
  const now = Date.now();
  return (
    <time dateTime={new Date(at).toISOString()} className="whitespace-nowrap">
      {stampOf(at, groupOf(at, now, zone).recent, now, zone)}
    </time>
  );
}

/**
 * The one row of the Library's four tabs (Needs you, Concepts, Files,
 * History; docs/design.md): its title in the book face with its badges,
 * who and when quiet on the right (who under the line on a phone), and one
 * muted line under it. Every tab fills the same slots, so its rows are one
 * height: a row always has its line. Who is a name, or the part of an
 * email before its @ (`Who`). The tab's own row (a link, a row that opens,
 * a row with buttons) holds it.
 */
export function RowText({
  title,
  badges,
  who,
  when,
  line,
}: {
  title: ReactNode;
  badges?: ReactNode;
  /** Who wrote, added or changed it, in words: "Maya, Claude Code". */
  who?: string | null;
  /** When it happened (ms): its stamp on the right. */
  when?: number;
  line?: ReactNode;
}) {
  return (
    <div data-slot="row-text" className="flex w-full min-w-0 flex-col gap-1">
      <div className="flex items-baseline gap-4">
        <ItemEntry className="flex-1">
          <ItemEntryTitle className="min-w-0 break-words">{title}</ItemEntryTitle>
          {badges}
        </ItemEntry>
        <ItemMeta
          who={who ? <Who>{who}</Who> : undefined}
          when={when === undefined ? undefined : <Stamp at={when} />}
        />
      </div>
      {line && <p className="line-clamp-1 text-sm text-muted-foreground">{line}</p>}
      {/* On a phone, who moves under the line (ItemMeta keeps only when). */}
      {who && (
        <p className="line-clamp-1 text-sm text-muted-foreground sm:hidden">
          <Who>{who}</Who>
        </p>
      )}
    </div>
  );
}

/**
 * A tab's rows under the timeline's headings (Today, Yesterday, Earlier
 * this week, a month), each heading over a hairline and each row under
 * one: every Library tab lists this way. `at` is a row's moment, or none
 * (a search's best matches: one run with no heading).
 */
export function DayGroups<T>({
  rows,
  at,
  rowKey,
  row,
}: {
  rows: T[];
  at: (row: T) => number | undefined;
  rowKey: (row: T) => string;
  row: (row: T) => ReactNode;
}) {
  const zone = useViewerZone();
  return (
    <div className="flex flex-col gap-section">
      {byDay(rows, at, Date.now(), zone).map((g) => (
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
  );
}
