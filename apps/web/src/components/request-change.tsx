"use client";

import { useState, useTransition } from "react";
import { askChange } from "@/app/dashboard/note-actions";
import { Button } from "@/components/ui/button";
import {
  type createDialogController,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { agentMark } from "@/lib/agent-policy";
import { toast } from "@/lib/toast";

/** The most a note holds (convex/notes.ts NOTE_MAX). */
const MAX = 500;

/** What a change is asked on: a concept, or a folder. */
export type ChangeTarget = { id: string } | { dir: string };

/** What opens Request a change from anywhere in the dashboard (library-dialogs.tsx). */
export type RequestController = ReturnType<typeof createDialogController>;

/**
 * "Request a change", on a concept or a folder: one sentence for the
 * library's agents. It waits under Needs you, Waiting for your agent; the
 * next agent connected writes the change, and it comes back to approve.
 * Nobody edits the text here, and there's nothing to copy to an agent.
 * One dialog for the dashboard (library-dialogs.tsx): a concept's title
 * row, a folder's right-click menu and the command palette open it, each
 * naming what it's on (`target`).
 */
export function RequestChangeDialog({
  controller,
  target,
}: {
  controller: RequestController;
  target: ChangeTarget | null;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      if (!target) return;
      const out = await askChange(target, text);
      if (!out.ok) return setError(out.error);
      controller.close();
      setText("");
      setError(null);
      toast("Left for your agents. It comes back under Change requests.");
    });
  return (
    <Dialog controller={controller}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Request a change</DialogTitle>
          <DialogDescription>
            Your next connected agent writes it, and it comes back for approval.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-inner"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) send();
          }}
        >
          <Field>
            <FieldLabel>What should change?</FieldLabel>
            <Textarea
              value={text}
              maxLength={MAX}
              rows={3}
              required
              autoFocus
              onChange={(e) => setText(e.target.value)}
              {...agentMark("form.field")}
            />
          </Field>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => controller.close()}
              {...agentMark("form.cancel")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !text.trim()} {...agentMark("change.ask")}>
              {pending && <Spinner data-icon="inline-start" />}
              Send
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
