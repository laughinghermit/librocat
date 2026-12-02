"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { agentMark, type ControlId } from "@/lib/agent-policy";

/**
 * One value a person edits in place (a library's name, their own): the
 * field at the form width, and Save beside it only once the value differs
 * from what is saved, so a screen at rest shows no dead button. Enter saves.
 */
export function SaveField({
  label,
  control,
  initial,
  pending,
  onSave,
  maxLength = 60,
}: {
  /** What the field holds, for a screen reader ("Library name"). */
  label: string;
  /** Save's agent policy id (`agent-policy.ts`). */
  control: ControlId;
  initial: string;
  pending: boolean;
  onSave: (value: string) => void;
  maxLength?: number;
}) {
  const [value, setValue] = useState(initial);
  const next = value.trim();
  const changed = next !== "" && next !== initial;
  return (
    <form
      className="flex w-full max-w-form gap-2 sm:w-80"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && !pending) onSave(next);
      }}
    >
      <Input
        aria-label={label}
        {...agentMark("form.field")}
        value={value}
        maxLength={maxLength}
        onChange={(e) => setValue(e.target.value)}
        required
      />
      {changed && (
        <Button type="submit" variant="outline" disabled={pending} {...agentMark(control)}>
          Save
        </Button>
      )}
    </form>
  );
}
