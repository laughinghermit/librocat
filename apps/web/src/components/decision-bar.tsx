"use client";

import { useState } from "react";
import { decideChange } from "@/app/dashboard/libro/actions";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { agentMark } from "@/lib/agent-policy";

/** What the viewer may do with a change request (convex/changes.ts request `can_*`). */
export type Deciding = {
  approve: boolean;
  sendBack: boolean;
  reject: boolean;
  withdraw: boolean;
};

const NOTE = {
  send_back: {
    label: "What should change? Its agent reads this.",
    press: "Send back",
    control: "change.send-back",
  },
  reject: { label: "Why? (optional)", press: "Reject", control: "change.reject" },
} as const;

/**
 * A change request's one decision, the same bar on the request's page, on
 * each of its changed files and on the concept: Approve, Send back, Reject,
 * and Withdraw for the one who asked. The note's field shows only once
 * Send back or Reject is chosen (sending back needs it); `back` is the
 * address the decision returns to. Who can't decide sees `reason` instead.
 */
export function DecisionBar({
  id,
  count,
  can,
  back,
  reason,
}: {
  id: string;
  /** How many changes it holds. */
  count: number;
  can: Deciding;
  back: string;
  /** One line for who can't decide: "Admins approve changes here." */
  reason?: string;
}) {
  const [noting, setNoting] = useState<"send_back" | "reject" | null>(null);
  if (noting) {
    const words = NOTE[noting];
    return (
      <form
        action={decideChange.bind(null, id, noting, back)}
        className="flex flex-col gap-inner lg:w-96"
      >
        <Field>
          <FieldLabel htmlFor="note">{words.label}</FieldLabel>
          <Textarea
            id="note"
            name="note"
            maxLength={1000}
            rows={2}
            required={noting === "send_back"}
            autoFocus
            {...agentMark("form.field")}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <SubmitButton {...agentMark(words.control)}>{words.press}</SubmitButton>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setNoting(null)}
            {...agentMark("form.cancel")}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  }
  const decides = can.approve || can.sendBack || can.reject;
  if (!decides && !can.withdraw) {
    return reason ? <p className="text-sm text-muted-foreground">{reason}</p> : null;
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {can.approve && (
          <form action={decideChange.bind(null, id, "approve", back)}>
            <SubmitButton {...agentMark("change.approve")}>
              {count > 1 ? `Approve ${count} changes` : "Approve"}
            </SubmitButton>
          </form>
        )}
        {can.sendBack && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setNoting("send_back")}
            {...agentMark("library.row")}
          >
            Send back
          </Button>
        )}
        {can.reject && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setNoting("reject")}
            {...agentMark("library.row")}
          >
            Reject
          </Button>
        )}
        {can.withdraw && (
          <form action={decideChange.bind(null, id, "withdraw", back)}>
            <SubmitButton variant="outline" {...agentMark("change.withdraw")}>
              Withdraw
            </SubmitButton>
          </form>
        )}
      </div>
      {!decides && reason && <p className="text-sm text-muted-foreground">{reason}</p>}
    </div>
  );
}
