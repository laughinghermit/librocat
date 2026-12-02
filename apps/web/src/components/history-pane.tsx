import { History } from "lucide-react";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { LocalMoment } from "@/components/local-date";
import { Badge } from "@/components/ui/badge";
import { changeHref, counted, dayLabel, folderLabel, historyHref, todayFor } from "@/lib/explorer";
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
 * History, a folder of days: each day a folder ("14 changes by 3 people"),
 * and inside it that day's changes, newest first, each opening the concept
 * at that version with what it changed. Days are the viewer's own (`tz`,
 * minutes behind UTC, in the address). One counted call
 * (convex/explorer.ts history).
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
  let rows: ListRow[];
  if (day) {
    rows = data.rows.map((r) => ({
      key: r.key,
      href: r.id ? changeHref(dayAt(r.at, tz), r.revision, r.id, tz) : base,
      id: r.id ?? r.cid,
      icon: "revision",
      name: r.title,
      badge: (
        <Badge variant="outline">{r.id ? (KIND_WORD[r.kind] ?? "Updated") : "Deleted since"}</Badge>
      ),
      cells: [<LocalMoment key="at" at={r.at} />, whoOf(r)],
    }));
  } else {
    rows = data.days.map((d) => {
      // Whose changes: the people by name (Libro, or "An agent" with nobody behind it), two at most.
      const people = new Set(
        data.rows
          .filter((r) => dayAt(r.at, tz) === d.day)
          .map((r) => (r.libro ? "Libro" : r.person || "An agent")),
      );
      const label = dayLabel(d.day, today);
      return {
        key: d.day,
        href: historyHref(d.day, tz),
        id: d.day,
        icon: "folder",
        name: label,
        label: folderLabel(label, d.count, "change"),
        cells: [
          String(d.count),
          people.size <= 2 ? [...people].join(", ") : counted(people.size, "person", "people"),
        ],
      };
    });
  }
  return (
    <Pane crumbs={crumbs} here={params.after ? undefined : { kids: historyKids(data, tz, day) }}>
      {rows.length === 0 ? (
        <PaneLine icon={<History />}>
          {day
            ? "Nothing changed that day."
            : "No changes yet. Every change to a concept is kept here."}
        </PaneLine>
      ) : (
        <ExplorerList
          head={[
            { label: day ? "Concept" : "Day" },
            // A day's row: how many changes, and whose. A change's: when, and whose.
            day
              ? { label: "When", kind: "date" }
              : { label: "Changes", kind: "count", phone: true },
            { label: day ? "Who" : "People", kind: "who" },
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
