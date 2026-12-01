"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * The Library's two views: its concepts and its files. The view shows in
 * the address (`?tab=`), so a link opens on it and a refresh keeps it.
 */
export function LibraryTabs({
  initial,
  counts,
  concepts,
  files,
}: {
  initial: "concepts" | "files";
  counts: { concepts: number; files: number };
  concepts: ReactNode;
  files: ReactNode;
}) {
  const [value, setValue] = useState<string>(initial);
  // A new address (a filter, a decision's failure) may name another view.
  // The view opened on goes in the address, so a decision's re-render (the
  // last one leaves nothing waiting) stays on it.
  useEffect(() => {
    setValue(initial);
    const url = new URL(window.location.href);
    if (!url.searchParams.has("tab")) {
      url.searchParams.set("tab", initial);
      window.history.replaceState(null, "", url);
    }
  }, [initial]);
  return (
    <Tabs
      value={value}
      onValueChange={(v) => {
        setValue(v);
        const url = new URL(window.location.href);
        // The choice is kept, so a refresh opens the view picked, either way.
        url.searchParams.set("tab", v);
        window.history.replaceState(null, "", url);
      }}
    >
      <TabsList variant="line">
        <TabsTrigger value="concepts">
          Concepts <Badge variant="secondary">{counts.concepts.toLocaleString("en-US")}</Badge>
        </TabsTrigger>
        <TabsTrigger value="files">
          Files <Badge variant="secondary">{counts.files}</Badge>
        </TabsTrigger>
      </TabsList>
      <TabsContent value="concepts">{concepts}</TabsContent>
      <TabsContent value="files">{files}</TabsContent>
    </Tabs>
  );
}
