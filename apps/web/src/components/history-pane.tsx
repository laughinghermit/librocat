import { History } from "lucide-react";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { LocalTime } from "@/components/local-date";
import { Badge } from "@/components/ui/badge";
import { changeHref } from "@/lib/explorer";
import { dayAt, dayName, type Span, spanCrumbs } from "@/lib/history-periods";
import { getHistory, type HistoryRows } from "@/lib/librocat";
import { historyKids, spanHref } from "@/lib/tree-nodes";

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

/**
 * History, one timeline as an IDE shows a file's: every change to a
 * concept, newest first, under the date it was made (an imported change
 * its own date; a date, never "Today"), each row the concept and what was done to it,
 * when, and by whom, opening the concept at that version. `span`: the
 * timeline narrowed to a year, a month, a week or a day (`?from=&to=`), as
 * the tree files it (history-periods.ts); its breadcrumb is the way down
 * (History › 2026 › December › Dec 1 – 6 › Dec 2, 2026), each step a link.
 * Dates are the viewer's own (`tz`, minutes behind UTC, in the address).
 * One counted call (convex/explorer.ts history), which also says what the
 * tree lists under the span.
 */
export async function HistoryPane({
  span,
  tz,
  params,
}: {
  span?: Span;
  tz: number;
  /** The next read (`after`) and the page it starts on (`at`: `from` names the span here). */
  params: { after?: string; at?: string };
}) {
  const steps = spanCrumbs(span);
  const crumbs: Crumb[] = steps.map((c, i) => ({
    label: c.label,
    href: i < steps.length - 1 ? spanHref(c.span, tz) : undefined,
  }));
  const here = steps[steps.length - 1];
  const { data, error } = await getHistory({
    from: span?.from,
    to: span?.to,
    cursor: params.after,
    offset: -tz,
  });
  if (!data) {
    return (
      <Pane crumbs={crumbs}>
        <div className="pt-4">
          <ErrorAlert>{error ?? "The history couldn't be read."}</ErrorAlert>
        </div>
      </Pane>
    );
  }
  const base = spanHref(span, tz);
  // Each date once, over its changes: the day each was made.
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
        name: dayName(on),
        cells: [],
      });
    }
    rows.push({
      key: r.key,
      href: r.id ? changeHref(on, r.revision, r.id, tz) : "",
      id: r.id ?? r.cid,
      icon: "revision",
      name: r.title,
      cells: [
        // What the change did, as Needs you's What leads with its chip: whole, never cut.
        <Badge key="what" variant="outline">
          {r.id ? (KIND_WORD[r.kind] ?? "Updated") : "Deleted since"}
        </Badge>,
        <LocalTime key="at" at={r.at} tz={tz} />,
        whoOf(r),
      ],
    });
  }
  const parent = steps.length > 1 ? steps[steps.length - 2] : undefined;
  return (
    <Pane
      crumbs={crumbs}
      // Where the span is in the tree (a day under its week), and what lies under it, from this
      // same read: opening it there needs no other.
      here={{
        value: here?.value || "history",
        ...(here?.value.startsWith("day:") && parent ? { parent: parent.value } : {}),
        kids: params.after ? undefined : historyKids(data, span, tz),
      }}
    >
      {rows.length === 0 ? (
        <PaneLine icon={<History />}>
          {span
            ? "Nothing changed then."
            : "No changes yet. Every change to a concept is kept here."}
        </PaneLine>
      ) : (
        <ExplorerList
          head={[
            { label: "Change" },
            { label: "What", kind: "change" },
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
          moreFrom="at"
          offset={params.after ? Math.max(0, Number(params.at) - 1 || 0) : 0}
          first={base}
        />
      )}
    </Pane>
  );
}
