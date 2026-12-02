"use client";

import { DayGroups, RowText } from "@/components/library-list";
import { useTyped } from "@/components/library-tabs";
import {
  LibraryToolbar,
  matchesWords,
  SearchBox,
  useSelection,
} from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import { Badge } from "@/components/ui/badge";
import { EmptyLine } from "@/components/ui/empty";
import { Item } from "@/components/ui/item";
import { NavLink } from "@/components/ui/nav-link";
import { applySelection, type Facets, optionsOf, selectionQuery, whoValues } from "@/lib/filters";
import { FILES } from "@/lib/hrefs";
import { shortWho } from "@/lib/utils";

export type FileRow = {
  id: string;
  title: string;
  /** Its kind's word ("PDF", "Picture"): the Filter's Kind. */
  kind: string;
  /** Its one line: what it is, where it came from, and its size. */
  line: string;
  /** One of its own sentences, as Libro picked it (fileCatalog.ts): the line, when there is one. */
  description?: string;
  /** Who added it, when the file says: "Maya, Claude Code". */
  who?: string | null;
  /** When it came in: its place on the timeline. */
  at: number;
  /** "Reading…" or "Couldn't read it"; none when ready. */
  status?: { label: string; failed: boolean };
  href: string;
};

/**
 * The library's files, newest first (Files, a Library tab), as every tab
 * lists (DayGroups, RowText): what's typed in the search narrows them as
 * you type. Each row opens the file's page (preview, download, its
 * concepts, Delete).
 */
export function FileList({ files }: { files: FileRow[] }) {
  const { typed } = useTyped();
  const { sel } = useSelection();
  const filtered = sel.kind.length + sel.who.length > 0 || sel.date !== null;
  const shown = applySelection(files, sel, FACETS).filter(
    (f) => !typed || matchesWords(`${f.title} ${f.description ?? ""} ${f.line}`, typed),
  );
  if (shown.length === 0) return <EmptyLine>Nothing matches.</EmptyLine>;
  const query = selectionQuery(sel);
  return (
    <Paged
      key={`${typed}:${query}`}
      base={`${FILES}${query ? `&${query}` : ""}`}
      param="fpage"
      fit
      total={shown.length}
      render={(from, to, fit) => (
        <DayGroups
          headings={!filtered && !typed && from === 0 && to === shown.length}
          fit={fit}
          rows={shown.slice(from, to)}
          at={(f) => f.at}
          rowKey={(f) => f.id}
          row={(f) => (
            <Item variant="row" size="sm" render={<NavLink href={f.href} prefetch={false} />}>
              <RowText
                title={f.title}
                badges={
                  f.status && (
                    <Badge variant={f.status.failed ? "destructive" : "outline"}>
                      {f.status.label}
                    </Badge>
                  )
                }
                who={f.who}
                when={f.at}
                line={f.description ?? f.line}
              />
            </Item>
          )}
        />
      )}
    />
  );
}

/** A file's Kind (its kind's word, lowercase in the address) and Who (each name in its who). */
const kindsOf = (f: FileRow) => [f.kind.toLowerCase()];
const whosOf = (f: FileRow) => whoValues(f.who);
const FACETS: Facets<FileRow> = { kind: kindsOf, who: whosOf, at: (f) => f.at };

/**
 * Files' search, narrowing the rows on the page as you type, and its
 * Filter: the kinds and the people and agents among these files, the date
 * each came in, and the order. All of it over the rows already here,
 * asking nothing.
 */
export function FilesToolbar({ files }: { files: FileRow[] }) {
  const { typed, setTyped } = useTyped();
  const { sel, toggle, setDate, clear } = useSelection();
  const words = new Map(files.map((f) => [f.kind.toLowerCase(), f.kind]));
  return (
    <LibraryToolbar
      search={<SearchBox value={typed} onChange={setTyped} placeholder="Search files" size="lg" />}
      facets={[
        {
          key: "kind",
          label: "Kind",
          options: optionsOf(files, kindsOf, sel.kind, (v) => words.get(v) ?? v),
          picked: sel.kind,
          onToggle: (v) => toggle("kind", v),
        },
        {
          key: "who",
          label: "Who",
          options: optionsOf(files, whosOf, sel.who, shortWho),
          picked: sel.who,
          onToggle: (v) => toggle("who", v),
        },
      ]}
      date={sel.date}
      onDate={setDate}
      onClear={clear}
    />
  );
}
