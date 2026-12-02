"use client";

import { MessageSquarePlus } from "lucide-react";
import { useState, useTransition } from "react";
import { askChange } from "@/app/dashboard/note-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { agentMark } from "@/lib/agent-policy";
import { toast } from "@/lib/toast";

/** The most a note holds (convex/notes.ts NOTE_MAX). */
const MAX = 500;

/**
 * "Request a change", on a concept or a folder: one sentence for the
 * library's agents. It waits under Needs you, Waiting for your agent; the
 * next agent connected writes the change, and it comes back to approve.
 * Nobody edits the text here, and there's nothing to copy to an agent.
 */
export function RequestChange({ target }: { target: { id: string } | { dir: string } }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const out = await askChange(target, text);
      if (!out.ok) return setError(out.error);
      setOpen(false);
      setText("");
      setError(null);
      toast("Left for your agents. It comes back under Approve changes.");
    });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" size="sm" {...agentMark("library.add-menu")} />}
      >
        <MessageSquarePlus /> Request a change
      </DialogTrigger>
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
            <FieldLabel htmlFor="change-note">What should change?</FieldLabel>
            <Textarea
              id="change-note"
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
              onClick={() => setOpen(false)}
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
