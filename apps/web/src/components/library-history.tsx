"use client";

import { sentenceOf } from "@librocat/core/history";
import { useEffect, useRef, useState } from "react";
import { loadHistory } from "@/app/dashboard/concepts/actions";
import { type Entry, HistoryEntry } from "@/components/history-entry";
import { useLibraryTab, usePrepareTab, useTyped } from "@/components/library-tabs";
import {
  CHANGE_KINDS,
  type ChangeKind,
  HistoryToolbar,
  matchesWords,
} from "@/components/library-toolbar";
import { useViewerZone } from "@/components/local-date";
import { Paged } from "@/components/paged";
import { ItemGroupLabel } from "@/components/ui/item";
import { HISTORY } from "@/lib/hrefs";
import type { LibraryHistory } from "@/lib/librocat";
import { byDay, TIMELINE_PAGE as PER_PAGE } from "@/lib/timeline";

type Row = LibraryHistory["rows"][number];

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

const kindOf = (r: Row, k: ChangeKind) => (k === "approved" ? Boolean(r.approver) : r.kind === k);

/**
 * The Library's History tab: every change to the library's concepts,
 * newest first, under the timeline's day, week and month headings, each a
 * sentence of who did what and when, opening in place to what it changed.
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
  const [kind, setKind] = useState<ChangeKind | undefined>();
  const { typed } = useTyped();
  const tab = useLibraryTab();
  const prepare = usePrepareTab();
  const zone = useViewerZone();
  const loaded = useRef(Boolean(initial));

  // Read once, before the tab first shows (library-tabs.tsx keeps the screen till then).
  useEffect(() => {
    if (loaded.current) return prepare("history", null);
    prepare("history", async () => {
      if (loaded.current) return;
      try {
        setData(await loadHistory(null));
        loaded.current = true;
        setFailed(false);
      } catch {
        setFailed(true);
      }
    });
    return () => prepare("history", null);
  }, [prepare]);
  // Opened without the tab's switch (Back, after a refresh elsewhere): read it now.
  useEffect(() => {
    if (tab !== "history" || loaded.current) return;
    loaded.current = true;
    loadHistory(null)
      .then(setData)
      .catch(() => {
        loaded.current = false;
        setFailed(true);
      });
  }, [tab]);

  if (failed && !data) {
    return (
      <p className="text-sm text-muted-foreground">
        The history couldn't be read. Open the tab again to retry.
      </p>
    );
  }
  if (!data) return null;
  const rows = data.rows;
  const counts = Object.fromEntries(
    CHANGE_KINDS.map((k) => [k.value, rows.filter((r) => kindOf(r, k.value)).length]),
  ) as Record<ChangeKind, number>;
  const words = typed.trim();
  const shown = rows
    .filter((r) => !kind || kindOf(r, kind))
    .map((r) => ({ r, sentence: rowSentence(r) }))
    .filter(({ r, sentence }) => !words || matchesWords(`${sentence} ${r.cid}`, words));
  const narrowing = Boolean(words || kind);
  const more = data.cursor
    ? `${HISTORY}&hafter=${encodeURIComponent(data.cursor)}&hfrom=${offset + Math.max(1, Math.ceil(rows.length / PER_PAGE)) + 1}`
    : null;
  const now = Date.now();

  return (
    <>
      <HistoryToolbar kind={kind} setKind={setKind} counts={counts} />
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No changes yet.</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing here matches.</p>
      ) : (
        <Paged
          key={`${words}:${kind ?? ""}`}
          base={HISTORY}
          param="hpage"
          perPage={PER_PAGE}
          offset={narrowing ? 0 : offset}
          first={first}
          more={narrowing ? null : more}
          total={shown.length}
          render={(from, to) => (
            <div className="flex flex-col gap-section">
              {byDay(shown.slice(from, to), (s) => s.r.placedAt, now, zone).map((g) => (
                <section key={`${g.day}:${g.rows[0]?.r.key}`} className="flex flex-col">
                  {g.day && <ItemGroupLabel>{g.day}</ItemGroupLabel>}
                  <ul data-slot="history" className="flex flex-col border-t text-sm">
                    {g.rows.map(({ r, sentence }) => (
                      <HistoryEntry
                        key={r.key}
                        entry={entryOf(r, sentence)}
                        zone={zone}
                        now={now}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        />
      )}
    </>
  );
}

function entryOf(r: Row, sentence: string): Entry {
  return {
    key: r.key,
    id: r.id ?? r.cid,
    revision: r.revision,
    sentence,
    at: r.at,
    approver: r.approver,
    importedAt: r.importedAt,
  };
}
