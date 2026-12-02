import { History } from "lucide-react";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { LocalTime } from "@/components/local-date";
import { Badge } from "@/components/ui/badge";
import { changeHref, dayLabel, historyHref, todayFor } from "@/lib/explorer";
import { getHistory, type HistoryRows } from "@/lib/librocat";
import { historyKids } from "@/lib/tree-nodes";

type Row = HistoryRows["rows"][number];

/** A change's kind, on its row's badge. */
const KIND_WORD: Record<string, string> = {
  create: "Created",
  update: "Updated",
  rename: "Renamed",
  index: "Cataloged",
};

/** Who made a change: "Maya, Claude Code", or Libro. */
const whoOf = (r: Row) =>
  r.libro ? "Libro" : [r.person, r.agent].filter(Boolean).join(", ") || "An agent";

/** The day (`YYYY-MM-DD`) a moment falls on for someone `tz` minutes behind UTC. */
const dayAt = (at: number, tz: number) => todayFor(tz, at);

/**
 * History, one timeline as an IDE shows a file's: every change to a
 * concept, newest first, under the date it was made (a date, never
 * "Today"), each row the concept and what was done to it, when, and by
 * whom, opening the concept at that version. `day`: that day's changes
 * alone (`?day=`, where an old day's address lands). Dates are the
 * viewer's own (`tz`, minutes behind UTC, in the address). One counted
 * call (convex/explorer.ts history).
 */
export async function HistoryPane({
  day,
  tz,
  params,
}: {
  day?: string;
  tz: number;
  params: { after?: string; from?: string };
}) {
  const top: Crumb = { label: "History", href: day ? historyHref(undefined, tz) : undefined };
  const today = todayFor(tz);
  const crumbs: Crumb[] = day ? [top, { label: dayLabel(day, today) }] : [top];
  const { data, error } = await getHistory({ day, cursor: params.after, offset: -tz });
  if (!data) {
    return (
      <Pane crumbs={crumbs}>
        <div className="pt-4">
          <ErrorAlert>{error ?? "The history couldn't be read."}</ErrorAlert>
        </div>
      </Pane>
    );
  }
  const base = historyHref(day, tz);
  // Each date once, over its changes.
  const rows: ListRow[] = [];
  let over = "";
  for (const r of data.rows) {
    const on = dayAt(r.at, tz);
    if (on !== over) {
      over = on;
      rows.push({
        key: `day:${on}`,
        heading: true,
        href: "",
        id: on,
        icon: "revision",
        name: dayLabel(on, today),
        cells: [],
      });
    }
    rows.push({
      key: r.key,
      href: r.id ? changeHref(on, r.revision, r.id, tz) : "",
      id: r.id ?? r.cid,
      icon: "revision",
      name: r.title,
      badge: (
        <Badge variant="outline">{r.id ? (KIND_WORD[r.kind] ?? "Updated") : "Deleted since"}</Badge>
      ),
      cells: [<LocalTime key="at" at={r.at} />, whoOf(r)],
    });
  }
  return (
    <Pane
      crumbs={crumbs}
      // A day's own screen marks that day under History; the timeline's first page teaches
      // the tree History's days, so opening it there needs no read.
      here={
        day
          ? { value: `day:${day}`, parent: "history" }
          : { value: "history", kids: params.after ? undefined : historyKids(data, tz) }
      }
    >
      {rows.length === 0 ? (
        <PaneLine icon={<History />}>
          {day
            ? "Nothing changed that day."
            : "No changes yet. Every change to a concept is kept here."}
        </PaneLine>
      ) : (
        <ExplorerList
          head={[
            { label: "Change" },
            { label: "Time", kind: "date" },
            { label: "By", kind: "who" },
          ]}
          rows={rows}
          base={base}
          more={
            data.cursor
              ? `${base}${base.includes("?") ? "&" : "?"}after=${encodeURIComponent(data.cursor)}`
              : null
          }
          moreFrom="from"
          offset={params.after ? Math.max(0, Number(params.from) - 1 || 0) : 0}
          first={base}
        />
      )}
      {"capped" in data && data.capped && (
        <p className="pt-2 text-xs text-muted-foreground">
          A very busy day: these are its first changes.
        </p>
      )}
    </Pane>
  );
}
