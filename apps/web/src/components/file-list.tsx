"use client";

import Link from "next/link";
import { useLibraryView } from "@/components/library-tabs";
import { matchesWords } from "@/components/library-toolbar";
import { Paged } from "@/components/paged";
import { Badge } from "@/components/ui/badge";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";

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
 * The library's files, newest first, when the Filter shows them: what's
 * typed in the search narrows them as you type. Each row opens the file's
 * page (preview, download, its concepts, Delete).
 */
export function FileList({ files }: { files: FileRow[] }) {
  const { typed } = useLibraryView();
  const shown = files.filter(
    (f) => !typed || matchesWords(`${f.title} ${f.description ?? ""} ${f.line}`, typed),
  );
  if (shown.length === 0) return <p className="text-sm text-muted-foreground">Nothing matches.</p>;
  return (
    <Paged
      key={typed}
      base="/dashboard?tab=files"
      param="fpage"
      gap="none"
      items={shown.map((f) => (
        <li key={f.id} className="border-b">
          <Item variant="row" size="sm" render={<Link href={f.href} prefetch={false} />}>
            <ItemContent className="min-w-0">
              <ItemTitle className="max-w-full">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-serif text-base">{f.title}</span>
                  {f.status && (
                    <Badge variant={f.status.failed ? "destructive" : "secondary"}>
                      {f.status.label}
                    </Badge>
                  )}
                </span>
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
