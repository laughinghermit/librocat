"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { TabLink } from "@/components/tab-link";

const keyOf = (library: string) => `librocat.folder-view.${library}`;

/**
 * A Concepts folder's List | Read: the folder as rows, or read as one page
 * (`?view=read`). List is where a folder opens; the choice is remembered
 * for the library while the tab lives (sessionStorage, nowhere else), so
 * the next folder opens the same way.
 */
export function FolderView({
  library,
  name,
  list,
  read,
  view,
  chosen,
}: {
  library: string;
  /** The folder's name, for what an agent hears: "Read deploys as one page". */
  name: string;
  list: string;
  read: string;
  view: "list" | "read";
  /** The address says which (`?view=`): nothing remembered overrides it. */
  chosen: boolean;
}) {
  const router = useRouter();
  useEffect(() => {
    if (chosen) return;
    try {
      if (view === "list" && sessionStorage.getItem(keyOf(library)) === "read")
        router.replace(read);
    } catch {
      // No storage: List.
    }
  }, [chosen, view, library, read, router]);
  const remember = (to: "list" | "read") => () => {
    try {
      sessionStorage.setItem(keyOf(library), to);
    } catch {
      // Not remembered.
    }
  };
  return (
    <nav aria-label="View" className="flex gap-1 print:hidden">
      <TabLink
        href={list}
        current={view === "list"}
        variant="pill"
        size="sm"
        control="library.view"
        onClick={remember("list")}
        label={`List ${name}`}
      >
        List
      </TabLink>
      <TabLink
        href={read}
        current={view === "read"}
        variant="pill"
        size="sm"
        control="library.view"
        onClick={remember("read")}
        label={`Read ${name} as one page`}
      >
        Read
      </TabLink>
    </nav>
  );
}
