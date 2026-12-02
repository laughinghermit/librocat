"use client";

import { useOptimistic, useTransition } from "react";
import { setApprovals } from "@/app/dashboard/libro/actions";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { agentMark } from "@/lib/agent-policy";

/**
 * Settings' "Approve changes" switch, in its card's header (the card says
 * what on and off do): a shadcn Switch over the server action, flipped at
 * once. Its Admins only (convex/changes.ts setApprovals).
 */
export function ApprovalsSwitch({ enabled }: { enabled: boolean }) {
  const [pending, start] = useTransition();
  const [on, setOn] = useOptimistic(enabled);
  return (
    <div className="flex items-center gap-2">
      {pending && <Spinner />}
      <Switch
        aria-label="Approve changes"
        {...agentMark("library.approvals")}
        checked={on}
        disabled={pending}
        onCheckedChange={(next) => {
          start(async () => {
            setOn(next);
            await setApprovals(next);
          });
        }}
      />
    </div>
  );
}
