"use client";

import { sentenceOf } from "@librocat/core/history";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { loadHistory } from "@/app/dashboard/concepts/actions";
import { afterwords, RevisionRow } from "@/components/history-entry";
import { DayGroups, RowText } from "@/components/library-list";
import { useLibraryTab, usePrepareTab, useTyped } from "@/components/library-tabs";
import {
  LibraryToolbar,
  matchesWords,
  SearchBox,
  useSelection,
} from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import { Badge } from "@/components/ui/badge";
import { EmptyLine } from "@/components/ui/empty";
import { applySelection, type Facets, optionsOf, selectionQuery } from "@/lib/filters";
import { HISTORY } from "@/lib/hrefs";
import type { LibraryHistory } from "@/lib/librocat";
import { TIMELINE_PAGE as PER_PAGE } from "@/lib/timeline";
import { sentence, shortWho } from "@/lib/utils";

type Row = LibraryHistory["rows"][number];

/** History's kinds of change, as its Filter offers them. */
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
 * newest first (or oldest, the Filter's order), as every tab lists
 * (DayGroups, RowText): the concept's title with the kind of change, who
 * and when on the right, opening in place to what it changed.
 * Its rows are read the first time the tab opens (one counted call: an
 * indexed page of 100 changes), or came with the page when the address
 * named it; they page here 20 at a time, and past them `more` is the next
 * read's address. What's typed narrows them, and so does the Filter's kind.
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
  // The Filter's kinds and who, in the address (`?kind=create,update&who=Maya`).
  const { sel, toggle, clear } = useSelection();
  const { typed, setTyped } = useTyped();
  // The order every tab's Filter sets (`?sort=oldest`): the page reads it again.
  const order = useSearchParams().get("sort") === "oldest" ? "oldest" : "newest";
  const tab = useLibraryTab();
  const prepare = usePrepareTab();
  const loaded = useRef(Boolean(initial));

  // Read once, before the tab first shows (library-tabs.tsx keeps the screen till then).
  useEffect(() => {
    if (loaded.current) return prepare("history", null);
    prepare("history", async () => {
      if (loaded.current) return;
      try {
        setData(await loadHistory(null, order));
        loaded.current = true;
        setFailed(false);
      } catch {
        setFailed(true);
      }
    });
    return () => prepare("history", null);
  }, [prepare, order]);
  // Opened without the tab's switch (Back, after a refresh elsewhere): read it now.
  useEffect(() => {
    if (tab !== "history" || loaded.current) return;
    loaded.current = true;
    loadHistory(null, order)
      .then(setData)
      .catch(() => {
        loaded.current = false;
        setFailed(true);
      });
  }, [tab, order]);

  if (failed && !data) {
    return <EmptyLine>The history couldn't be read. Open the tab again to retry.</EmptyLine>;
  }
  if (!data) return null;
  const rows = data.rows;
  const words = typed.trim();
  const filtered = selectionQuery({ ...sel, oldest: false });
  const shown = applySelection(rows, sel, FACETS)
    .map((r) => ({ r, sentence: rowSentence(r) }))
    .filter(({ r, sentence }) => !words || matchesWords(`${sentence} ${r.cid}`, words));
  const narrowing = Boolean(words || filtered);
  const more = data.cursor
    ? `${HISTORY}${order === "oldest" ? "&sort=oldest" : ""}&hafter=${encodeURIComponent(data.cursor)}&hfrom=${offset + Math.max(1, Math.ceil(rows.length / PER_PAGE)) + 1}`
    : null;
  return (
    <>
      <LibraryToolbar
        search={
          <SearchBox value={typed} onChange={setTyped} placeholder="Search history" size="lg" />
        }
        kind={CHANGE_KINDS.map((k) => ({
          value: k.value,
          label: k.label,
          count: rows.filter((r) => kindOf(r, k.value)).length,
        }))}
        who={optionsOf(rows, whosOf, sel.who, shortWho)}
        picked={sel}
        onToggle={toggle}
        onClear={clear}
      />
      {rows.length === 0 ? (
        <EmptyLine>No changes yet.</EmptyLine>
      ) : shown.length === 0 ? (
        <EmptyLine>Nothing matches.</EmptyLine>
      ) : (
        <Paged
          key={`${words}:${filtered}`}
          base={`${HISTORY}${sel.oldest || filtered ? `&${selectionQuery(sel)}` : ""}`}
          param="hpage"
          perPage={PER_PAGE}
          offset={narrowing ? 0 : offset}
          first={first}
          more={narrowing ? null : more}
          total={shown.length}
          render={(from, to) => (
            <DayGroups
              rows={shown.slice(from, to)}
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
