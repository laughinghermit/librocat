import { History } from "lucide-react";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { LocalTime, Stamp } from "@/components/local-date";
import { Badge } from "@/components/ui/badge";
import { changeHref } from "@/lib/explorer";
import {
  dayAt,
  dayName,
  periodChildren,
  type Span,
  spanCrumbs,
  spanKind,
} from "@/lib/history-periods";
import { getHistory, getHistoryFolder, type HistoryRows } from "@/lib/librocat";
import { periodKids, spanHref } from "@/lib/tree-nodes";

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
 * History, as a file explorer lists folders (docs/design.md, "History"):
 * the pane is what's under the period chosen, as the tree lists it
 * (history-periods.ts periodChildren, one list for both, newest first).
 * History's years, a year's months, a month's weeks ("Dec 1 – 6"), a
 * week's days ("Dec 2, 2026"), each a row with how many changes it holds
 * (a week's and a day's, up to 100) and when its last was made; a day
 * lists its changes, each the concept and what was done to it, when, and
 * by whom, opening the concept at that version. `span`: the period
 * (`?from=&to=`; a run of days that is none shows the smallest that holds
 * it, page.tsx); its breadcrumb is the way down (History › 2026 ›
 * December › Dec 1 – 6), each step a link. Dates are the viewer's own
 * (`tz`, minutes behind UTC, in the address). One counted call
 * (convex/explorer.ts historyFolder, or history for a day), which also
 * says what the tree lists under it. History's own list starts with one
 * row that is no period, "Latest changes": a link to the newest day that
 * has changes (the pane's alone; the tree stays its folders).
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
  if (span && spanKind(span) === "day") return <DayPane day={span} tz={tz} params={params} />;
  const steps = spanCrumbs(span);
  const crumbs: Crumb[] = steps.map((c, i) => ({
    label: c.label,
    href: i < steps.length - 1 ? spanHref(c.span, tz) : undefined,
  }));
  const here = steps[steps.length - 1];
  const { data, error } = await getHistoryFolder({ from: span?.from, to: span?.to, offset: -tz });
  if (!data?.periods) {
    return (
      <Pane crumbs={crumbs}>
        <div className="pt-4">
          <ErrorAlert>{error ?? "The history couldn't be read."}</ErrorAlert>
        </div>
      </Pane>
    );
  }
  const { unit, keys } = data.periods;
  const of = span ? (unit === "month" ? span.from.slice(0, 4) : span.from.slice(0, 7)) : null;
  // What the tree lists under this period, from this same read (a week's days are its month's
  // kids: the month's other weeks come with them only when the month is read).
  const kids =
    span && spanKind(span) === "week"
      ? { [here?.value ?? ""]: periodKids("day", of, keys, tz)[here?.value ?? ""] ?? { nodes: [] } }
      : periodKids(unit, of, keys, tz);
  const facts = data.facts as Record<string, { at: number; count: number | null; more: boolean }>;
  const rows: ListRow[] = periodChildren(span, keys).map((p) => {
    const f = facts[p.value];
    return {
      key: p.value,
      href: spanHref(p.span, tz),
      id: p.name,
      icon: p.day ? "day" : "folder",
      name: p.name,
      label: p.label,
      cells: [
        f?.count === null || f?.count === undefined ? "" : `${f.count}${f.more ? "+" : ""}`,
        f?.at ? <Stamp key="at" at={f.at} tz={tz} /> : "",
      ],
    };
  });
  // History's one shortcut, on its root alone and never in the tree: the newest day that has
  // changes, a link to that day's own page. The day is the newest change's (this read's own
  // newest year says when), on the viewer's clock as the day pages file it: no other read.
  const newest = span ? 0 : Math.max(0, ...rows.map((r) => facts[r.key]?.at ?? 0));
  if (newest > 0) {
    const day = dayAt(newest, tz);
    rows.unshift({
      key: "latest",
      href: spanHref({ from: day, to: day }, tz),
      id: dayName(day),
      icon: "revision",
      name: "Latest changes",
      cells: ["", <Stamp key="at" at={newest} tz={tz} />],
    });
  }
  const base = spanHref(span, tz);
  return (
    <Pane crumbs={crumbs} here={{ value: here?.value || "history", kids }}>
      {rows.length === 0 ? (
        <PaneLine icon={<History />}>
          {span
            ? "Nothing changed then."
            : "No changes yet. Every change to a concept is kept here."}
        </PaneLine>
      ) : (
        <ExplorerList
          head={[
            { label: "Name" },
            { label: "Changes", kind: "count" },
            { label: "Last change", kind: "date" },
          ]}
          rows={rows}
          base={base}
        />
      )}
    </Pane>
  );
}

/**
 * A day of History: its changes, newest first, each the concept and what
 * was done to it, when, and by whom, paged to the window. The day is the
 * page (its breadcrumb's last step), so no date heading. One counted call
 * (convex/explorer.ts history).
 */
async function DayPane({
  day,
  tz,
  params,
}: {
  day: Span;
  tz: number;
  params: { after?: string; at?: string };
}) {
  const span = day;
  // History › 2026 › December › Dec 1 – 6 › Dec 2, 2026: the day the last step, the page.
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
  const rows: ListRow[] = [];
  for (const r of data.rows) {
    const on = dayAt(r.at, tz);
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
      // Where the day is in the tree: under its week. A day has nothing under it.
      here={{ value: here?.value ?? "history", ...(parent ? { parent: parent.value } : {}) }}
    >
      {rows.length === 0 ? (
        <PaneLine icon={<History />}>Nothing changed then.</PaneLine>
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
