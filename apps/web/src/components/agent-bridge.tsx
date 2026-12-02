"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { type Ask, currentAsk, onAsk } from "@/lib/agent-asks";

/** WebMCP's registration, where the browser has it (docs: ui-sdk agents.md, WebMCP). */
const webMCP = () =>
  typeof (document as { modelContext?: { registerTool?: unknown } }).modelContext?.registerTool ===
  "function";

/**
 * The dashboard's page tools for the person's browser agent (lib/agent-bridge.ts),
 * and the question it asks before an ordinary write. In a browser without
 * WebMCP this renders nothing and loads nothing more.
 */
export function AgentBridge() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // In development the bridge starts in any browser, for the console (`agent.snapshot()`).
    if (!webMCP() && process.env.NODE_ENV !== "development") return;
    let live = true;
    import("@/lib/agent-bridge").then((m) => {
      if (!live) return;
      m.startAgentBridge();
      setOn(true);
    });
    return () => {
      live = false;
    };
  }, []);
  return on ? <AgentAsk /> : null;
}

/**
 * "Your agent wants to …": Allow or Don't allow, in the page, one step at a
 * time. Kept from the agent (`data-agent-hidden`), so only the person answers.
 */
function AgentAsk() {
  const ask = useSyncExternalStore(onAsk, currentAsk, () => null);
  // The question stays on screen while the dialog closes.
  const [shown, setShown] = useState<Ask | null>(null);
  useEffect(() => {
    if (ask) setShown(ask);
  }, [ask]);
  const answer = (yes: boolean) => ask?.answer(yes);
  return (
    <div data-agent-hidden className="contents">
      <AlertDialog open={!!ask} onOpenChange={(open) => !open && answer(false)}>
        <AlertDialogContent data-agent-hidden>
          <AlertDialogHeader>
            <AlertDialogTitle>Your agent wants to {lower(shown?.does)}</AlertDialogTitle>
            <AlertDialogDescription>
              {shown?.detail ? `${shown.detail}. ` : ""}Nothing changes unless you allow it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Don't allow</AlertDialogCancel>
            <Button onClick={() => answer(true)}>Allow</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** "Rename this library" as the end of "Your agent wants to …". */
const lower = (s?: string) => (s ? `${s[0].toLowerCase()}${s.slice(1)}` : "");
