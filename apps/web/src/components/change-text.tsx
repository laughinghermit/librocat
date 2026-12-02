"use client";

import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { agentMark } from "@/lib/agent-policy";

/**
 * An edit's text, two ways: what it changes (the diff), or the text as it
 * would read. One small switch over it, pressed for Proposed; it changes
 * nothing but what shows.
 */
export function ChangeText({
  changes,
  proposed,
  first = "changes",
}: {
  changes: ReactNode;
  proposed: ReactNode;
  first?: "changes" | "proposed";
}) {
  const [show, setShow] = useState(first);
  const on = show === "proposed";
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Button
          type="button"
          variant={on ? "secondary" : "outline"}
          size="sm"
          aria-pressed={on}
          onClick={() => setShow(on ? "changes" : "proposed")}
          {...agentMark("library.view")}
        >
          Proposed
        </Button>
      </div>
      {on ? proposed : changes}
    </div>
  );
}
