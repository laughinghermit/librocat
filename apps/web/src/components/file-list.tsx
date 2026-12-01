"use client";

import Link from "next/link";
import { DayGroups, RowText } from "@/components/library-list";
import { useTyped } from "@/components/library-tabs";
import { matchesWords, OrderToolbar } from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import { Badge } from "@/components/ui/badge";
import { EmptyLine } from "@/components/ui/empty";
import { Item } from "@/components/ui/item";
import { FILES } from "@/lib/hrefs";
import { TIMELINE_PAGE as PER_PAGE } from "@/lib/timeline";

export type FileRow = {
  id: string;
  title: string;
  /** Its one line: what it is, where it came from, and its size. */
  line: string;
  /** One of its own sentences, as Libro picked it (fileCatalog.ts): the line, when there is one. */
  description?: string;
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
  const shown = files.filter(
    (f) => !typed || matchesWords(`${f.title} ${f.description ?? ""} ${f.line}`, typed),
  );
  if (shown.length === 0) return <EmptyLine>Nothing matches.</EmptyLine>;
  return (
    <Paged
      key={typed}
      base={FILES}
      param="fpage"
      perPage={PER_PAGE}
      total={shown.length}
      render={(from, to) => (
        <DayGroups
          rows={shown.slice(from, to)}
          at={(f) => f.at}
          rowKey={(f) => f.id}
          row={(f) => (
            <Item variant="row" size="sm" render={<Link href={f.href} prefetch={false} />}>
              <RowText
                title={f.title}
                badges={
                  f.status && (
                    <Badge variant={f.status.failed ? "destructive" : "outline"}>
                      {f.status.label}
                    </Badge>
                  )
                }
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

/** Files' search, narrowing the rows on the page as you type, and its Filter (the order). */
export function FilesToolbar() {
  const { typed, setTyped } = useTyped();
  return <OrderToolbar placeholder="Search files" value={typed} onChange={setTyped} />;
}
