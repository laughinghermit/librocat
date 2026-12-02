"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { agentMark } from "@/lib/agent-policy";
import { UPDATED } from "@/lib/convex-error";

const KEY = "librocat:updated-reload";
const HOUR = 3_600_000;

/**
 * At most one automatic full reload per tab an hour (sessionStorage), so a
 * page that fails for another reason never loops; without storage, none.
 */
function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < HOUR) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return;
  }
  location.reload();
}

/**
 * "librocat was updated. Reload to continue.", for a page served by an older
 * site deployment the backend has moved past (src/lib/skew.ts), with a
 * Reload button: a full reload, which loads the current deployment.
 */
export function ReloadNotice() {
  useEffect(reloadOnce, []);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span>{UPDATED}</span>
      <Button
        size="sm"
        variant="outline"
        onClick={() => location.reload()}
        {...agentMark("nav.update")}
      >
        Reload
      </Button>
    </div>
  );
}
