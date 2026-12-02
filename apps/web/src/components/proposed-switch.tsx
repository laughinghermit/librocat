"use client";

import { type ReactNode, useState, useTransition } from "react";
import { openProposed } from "@/app/dashboard/open-actions";
import { FileNotice } from "@/components/file-notice";
import { Button } from "@/components/ui/button";
import { GridLink } from "@/components/ui/grid";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import { waitsLine } from "@/lib/need-words";

/**
 * In a concept's row, when a change waits on it: Current | Proposed. Current
 * is the row's own text (`children`); Proposed is the change as asked, with
 * its decision, read when it's chosen (one query, kept while the row is
 * open). `part`: the change on its request's page; `kind`: what it does
 * (edit, delete), said as Needs you's list says it.
 */
export function ProposedSwitch({
  id,
  request,
  part,
  kind,
  children,
}: {
  id: string;
  request: string;
  part: string;
  kind: string;
  children: ReactNode;
}) {
  const [view, setView] = useState<"current" | "proposed">("current");
  const [proposed, setProposed] = useState<ReactNode>(null);
  const [pending, start] = useTransition();
  const show = () => {
    setView("proposed");
    if (proposed !== null) return;
    start(async () => {
      setProposed(
        await openProposed(id, request, window.location.pathname + window.location.search),
      );
    });
  };
  return (
    <div className="flex flex-col gap-3">
      <FileNotice
        action={
          <>
            <Button
              variant={view === "current" ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={view === "current"}
              onClick={() => setView("current")}
              {...agentMark("library.view")}
            >
              Current
            </Button>
            <Button
              variant={view === "proposed" ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={view === "proposed"}
              onClick={show}
              {...agentMark("library.view")}
            >
              Proposed
            </Button>
          </>
        }
      >
        <GridLink href={part}>{waitsLine(kind)}</GridLink>
      </FileNotice>
      {view === "current" ? children : pending || proposed === null ? <Spinner /> : proposed}
    </div>
  );
}
