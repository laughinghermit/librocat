"use client";

import Link from "next/link";
import { useTyped } from "@/components/library-tabs";
import { matchesWords, OrderToolbar } from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemEntry,
  ItemEntryTitle,
  ItemTitle,
} from "@/components/ui/item";
import { FILES } from "@/lib/hrefs";

export type FileRow = {
  id: string;
  title: string;
  /** What it is ("PDF", "Web page"). */
  kind: string;
  /** Its one line: what it is, its size, and when it came in. */
  line: string;
  /** One of its own sentences, as Libro picked it (fileCatalog.ts). */
  description?: string;
  /** "Reading…" or "Couldn't read it"; none when ready. */
  status?: { label: string; failed: boolean };
  href: string;
};

/**
 * The library's files, newest first (Files, a Library tab): what's
 * typed in the search narrows them as you type. Each row opens the file's
 * page (preview, download, its concepts, Delete).
 */
export function FileList({ files }: { files: FileRow[] }) {
  const { typed } = useTyped();
  const shown = files.filter(
    (f) => !typed || matchesWords(`${f.title} ${f.description ?? ""} ${f.line}`, typed),
  );
  if (shown.length === 0) return <p className="text-sm text-muted-foreground">Nothing matches.</p>;
  return (
    <Paged
      key={typed}
      base={FILES}
      param="fpage"
      gap="none"
      items={shown.map((f) => (
        <li key={f.id} className="border-b">
          <Item variant="row" size="sm" render={<Link href={f.href} prefetch={false} />}>
            <ItemContent className="min-w-0">
              <ItemTitle className="max-w-full">
                <ItemEntry>
                  <ItemEntryTitle>{f.title}</ItemEntryTitle>
                  {f.status && (
                    <Badge variant={f.status.failed ? "destructive" : "outline"}>
                      {f.status.label}
                    </Badge>
                  )}
                </ItemEntry>
              </ItemTitle>
              {f.description && <ItemDescription>{f.description}</ItemDescription>}
              <ItemDescription>{f.line}</ItemDescription>
            </ItemContent>
          </Item>
        </li>
      ))}
    />
  );
}

/** Files' search, narrowing the rows on the page as you type, and its Filter (the order). */
export function FilesToolbar() {
  const { typed, setTyped } = useTyped();
  return <OrderToolbar placeholder="Search files" value={typed} onChange={setTyped} />;
}
