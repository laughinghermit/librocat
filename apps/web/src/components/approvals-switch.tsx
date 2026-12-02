"use client";

import { useOptimistic, useTransition } from "react";
import { setApprovals, setEditorApprovals } from "@/app/dashboard/libro/actions";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { agentMark } from "@/lib/agent-policy";

const SWITCHES = {
  approvals: { label: "Approve changes", set: setApprovals, control: "library.approvals" },
  editors: {
    label: "Editors can approve too",
    set: setEditorApprovals,
    control: "library.editor-approvals",
  },
} as const;

/**
 * Settings' "Approve changes" switch, and under it who approves ("Editors
 * can approve too"): a Switch over the server action, flipped at once. The
 * section says what on and off do. Its Admins only (convex/changes.ts).
 */
export function ApprovalsSwitch({
  enabled,
  which = "approvals",
}: {
  enabled: boolean;
  which?: keyof typeof SWITCHES;
}) {
  const [pending, start] = useTransition();
  const [on, setOn] = useOptimistic(enabled);
  const s = SWITCHES[which];
  return (
    <div className="flex items-center gap-2">
      {pending && <Spinner />}
      <Switch
        aria-label={s.label}
        {...agentMark(s.control)}
        checked={on}
        disabled={pending}
        onCheckedChange={(next) => {
          start(async () => {
            setOn(next);
            await s.set(next);
          });
        }}
      />
    </div>
  );
}
