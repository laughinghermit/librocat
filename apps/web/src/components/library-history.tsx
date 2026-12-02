"use client";

import { sentenceOf } from "@librocat/core/history";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { loadHistory } from "@/app/dashboard/concepts/actions";
import { Crumb, GroupList, useGroup } from "@/components/group-list";
import { afterwords, RevisionRow } from "@/components/history-entry";
import { DayGroups, RowText } from "@/components/library-list";
import { useLibraryTab, usePrepareTab, useTyped } from "@/components/library-tabs";
import {
  LibraryToolbar,
  matchesWords,
  SearchBox,
  useSelection,
} from "@/components/library-toolbar";
import { useViewerZone } from "@/components/local-date";
import { Paged } from "@/components/paged";
import { Badge } from "@/components/ui/badge";
import { EmptyLine } from "@/components/ui/empty";
import { dateQuery, dateRange } from "@/lib/dates";
import { applySelection, type Facets, optionsOf, selectionQuery } from "@/lib/filters";
import { counted, groupRows, needsGroups, withGroup } from "@/lib/groups";
import { HISTORY } from "@/lib/hrefs";
import type { LibraryHistory } from "@/lib/librocat";
import { dayOf } from "@/lib/timeline";
import { sentence, shortWho } from "@/lib/utils";

type Row = LibraryHistory["rows"][number];

/** History's kinds of change, as its Filter's Action offers them. */
const CHANGE_KINDS = [
  { value: "create", label: "Created" },
  { value: "update", label: "Updated" },
  { value: "rename", label: "Renamed" },
  { value: "index", label: "Cataloged by Libro" },
  { value: "approved", label: "Approved changes" },
] as const;
type ChangeKind = (typeof CHANGE_KINDS)[number]["value"];

/** A change as the Library's History says it: "Maya, with Claude Code, updated Rolling back a bad release." */
export function rowSentence(r: Row): string {
  const phrase =
    r.kind === "create"
      ? `created ${r.title}`
      : r.kind === "rename"
        ? `moved ${r.title} to ${r.cid}`
        : r.kind === "index"
          ? `cataloged ${r.title}`
          : `updated ${r.title}`;
  return sentenceOf(r, phrase);
}

/** A change's kind on its row's badge. */
const KIND_WORD: Record<string, string> = {
  create: "Created",
  update: "Updated",
  rename: "Renamed",
  index: "Cataloged",
};

/** Who made a change, as a Concepts row says who wrote one: "Maya, Claude Code", or Libro. */
const whoOf = (r: Row) =>
  r.libro ? "Libro" : [r.person, r.agent].filter(Boolean).join(", ") || "An agent";

/**
 * A row's one line, as every tab's row has one, never repeating its badge:
 * a new concept's description, or what the change touched ("The body and
 * tags.", "From a to b."), as the row brings it (model.ts libraryHistory);
 * else where the concept is. Then who approved it and whether it was
 * imported.
 */
export function rowLine(r: Row): string {
  const said = sentence((("summary" in r ? r.summary : null) ?? r.cid).trim());
  return `${said}${/[.!?]$/.test(said) ? "" : "."}${afterwords(r)}`;
}

const kindOf = (r: Row, k: ChangeKind) => (k === "approved" ? Boolean(r.approver) : r.kind === k);

/** The people and agents on a change (Libro, when it's Libro's), each a Who. */
const whosOf = (r: Row): string[] =>
  r.libro ? ["Libro"] : [r.person, r.agent].filter((w): w is string => Boolean(w));

/** A change's Kinds (an approved update is both) and Who, for the Filter. */
const FACETS: Facets<Row> = {
  kind: (r) => CHANGE_KINDS.filter((k) => kindOf(r, k.value)).map((k) => k.value),
  who: whosOf,
};

/**
 * The Library's History tab: every change to the library's concepts,
 * newest first (or oldest, the Filter's order). A long list is its days
 * first (Today, Yesterday, Nov 28), one line each, a day opening in place
 * under its breadcrumb; a short one, a search or a filter is the changes
 * themselves, as every tab lists (DayGroups, RowText): the concept's title with the kind of change, who
 * and when on the right, opening in place to what it changed.
 * Its rows are read the first time the tab opens (one counted call: an
 * indexed page of 100 changes), or came with the page when the address
 * named it; they page here a window's worth at a time, and past them
 * `more` is the next read's address. What's typed narrows them, and so do
 * the Filter's Action and Who; its Date reads the changes of those days
 * (one call: the server ranges over them).
 */
export function HistoryTab({
  initial,
  offset = 0,
  first,
}: {
  /** The page's own read, when the address named this tab. */
  initial?: LibraryHistory;
  /** Pages of earlier reads, before these rows. */
  offset?: number;
  first?: string;
}) {
  const [data, setData] = useState<LibraryHistory | null>(initial ?? null);
  const [failed, setFailed] = useState(false);
  // The Filter's actions, who and date, in the address (`?kind=create,update&who=Maya&when=week`).
  const { sel, toggle, setDate, clear } = useSelection();
  const { typed, setTyped } = useTyped();
  // The order every tab's Filter sets (`?sort=oldest`): the page reads it again.
  const order = useSearchParams().get("sort") === "oldest" ? "oldest" : "newest";
  const tab = useLibraryTab();
  const prepare = usePrepareTab();
  // The date the rows here were read for; null before any read.
  const dated = dateQuery(sel.date);
  const readFor = useRef<string | null>(initial ? dated : null);
  const date = useRef(sel.date);
  date.current = sel.date;

  // Read once, before the tab first shows (library-tabs.tsx keeps the screen till then).
  useEffect(() => {
    if (readFor.current !== null) return prepare("history", null);
    prepare("history", async () => {
      if (readFor.current !== null) return;
      try {
        setData(await loadHistory(null, order, dateRange(date.current)));
        readFor.current = dateQuery(date.current);
        setFailed(false);
      } catch {
        setFailed(true);
      }
    });
    return () => prepare("history", null);
  }, [prepare, order]);
  // Opened without the tab's switch (Back, after a refresh elsewhere), or a
  // new date picked: read it now, the rows here staying until it's back.
  useEffect(() => {
    if (tab !== "history" || readFor.current === dated) return;
    const was = readFor.current;
    readFor.current = dated;
    loadHistory(null, order, dateRange(date.current))
      .then((next) => {
        if (readFor.current !== dated) return;
        setData(next);
        setFailed(false);
      })
      .catch(() => {
        if (readFor.current === dated) readFor.current = was;
        setFailed(true);
      });
  }, [tab, order, dated]);

  const zone = useViewerZone();
  const now = Date.now();
  const days = groupRows(
    data?.rows ?? [],
    (r) => dayOf(r.placedAt, now, zone).key,
    (r) => r.placedAt,
  );
  const grouping = needsGroups(days.length, data?.rows.length ?? 0);
  const group = useGroup(grouping ? days.map((d) => d.key) : []);
  if (failed && !data) {
    return <EmptyLine>The history couldn't be read. Open the tab again to retry.</EmptyLine>;
  }
  if (!data) return null;
  const rows = data.rows;
  const words = typed.trim();
  const filtered = selectionQuery({ ...sel, oldest: false });
  // The server ranged over the date: here only the sections and the words narrow.
  const shown = applySelection(rows, { ...sel, date: null }, FACETS)
    .map((r) => ({ r, sentence: rowSentence(r) }))
    .filter(({ r, sentence }) => !words || matchesWords(`${sentence} ${r.cid}`, words));
  const narrowing = Boolean(words || sel.kind.length || sel.who.length);
  const more = data.cursor
    ? `${HISTORY}${order === "oldest" ? "&sort=oldest" : ""}${dated ? `&${dated}` : ""}&hafter=${encodeURIComponent(data.cursor)}`
    : null;
  // By day, once the list is long (lib/groups.ts): a day opens in place.
  // What's typed, a filter or a date lists the changes themselves.
  const base = `${HISTORY}${sel.oldest || filtered ? `&${selectionQuery(sel)}` : ""}`;
  const opened = days.find((d) => d.key === group.open);
  const listed = opened
    ? shown.filter(({ r }) => dayOf(r.placedAt, now, zone).key === opened.key)
    : shown;
  return (
    <>
      <LibraryToolbar
        search={
          <SearchBox value={typed} onChange={setTyped} placeholder="Search history" size="lg" />
        }
        facets={[
          {
            key: "kind",
            label: "Action",
            options: CHANGE_KINDS.map((k) => ({
              value: k.value,
              label: k.label,
              count: rows.filter((r) => kindOf(r, k.value)).length,
            })),
            picked: sel.kind,
            onToggle: (v) => toggle("kind", v),
          },
          {
            key: "who",
            label: "Who",
            options: optionsOf(rows, whosOf, sel.who, shortWho),
            picked: sel.who,
            onToggle: (v) => toggle("who", v),
          },
        ]}
        date={sel.date}
        onDate={setDate}
        onClear={clear}
      />
      {opened && (
        <Crumb
          root="Days"
          href={withGroup(base, null)}
          onBack={() => group.go(null)}
          label={dayOf(opened.at ?? now, now, zone).label}
          count={counted(listed.length, "change")}
          name="Group"
          control="library.group"
        />
      )}
      {rows.length === 0 ? (
        <EmptyLine>{dated ? "No changes in those days." : "No changes yet."}</EmptyLine>
      ) : grouping && !opened && !narrowing && !dated ? (
        <GroupList
          key={order}
          control="library.group"
          base={base}
          onOpen={group.go}
          more={more}
          moreFrom="hfrom"
          offset={offset}
          first={first}
          groups={days.map((d) => ({
            key: d.key,
            label: dayOf(d.at ?? now, now, zone).label,
            count: counted(d.rows.length, "change"),
            at: d.at,
            href: withGroup(base, d.key),
          }))}
        />
      ) : listed.length === 0 ? (
        <EmptyLine>Nothing matches.</EmptyLine>
      ) : (
        <Paged
          key={`${words}:${filtered}:${opened?.key ?? ""}`}
          base={opened ? withGroup(base, opened.key) : base}
          param="hpage"
          fit
          offset={narrowing || opened ? 0 : offset}
          first={opened ? undefined : first}
          more={narrowing || opened ? null : more}
          moreFrom="hfrom"
          total={listed.length}
          render={(from, to, fit) => (
            <DayGroups
              headings={
                !narrowing && !dated && !more && !opened && from === 0 && to === listed.length
              }
              fit={fit}
              rows={listed.slice(from, to)}
              at={(s) => s.r.placedAt}
              rowKey={(s) => s.r.key}
              row={({ r }) => (
                <RevisionRow id={r.id ?? r.cid} revision={r.revision} history>
                  <RowText
                    title={r.title}
                    badges={<Badge variant="outline">{KIND_WORD[r.kind] ?? "Changed"}</Badge>}
                    who={whoOf(r)}
                    when={r.at}
                    line={shortWho(rowLine(r))}
                  />
                </RevisionRow>
              )}
            />
          )}
        />
      )}
    </>
  );
}
