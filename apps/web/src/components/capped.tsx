"use client";

import { Children, type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { agentMark } from "@/lib/agent-policy";

/**
 * A list that isn't paged, read at a glance: its first `limit` rows, then
 * one quiet "Show all 14" that brings the rest, already on the page (no
 * request). A concept's versions (5), a team's members (10). `list`: the
 * rows are a list's items, so the button sits in one too.
 */
export function Capped({
  limit,
  list = false,
  children,
}: {
  limit: number;
  list?: boolean;
  children: ReactNode;
}) {
  const [all, setAll] = useState(false);
  const rows = Children.toArray(children);
  if (all || rows.length <= limit) return <>{rows}</>;
  const Tail = list ? "li" : "div";
  return (
    <>
      {rows.slice(0, limit)}
      <Tail className="pt-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setAll(true)}
          {...agentMark("list.more")}
        >
          Show all {rows.length}
        </Button>
      </Tail>
    </>
  );
}
