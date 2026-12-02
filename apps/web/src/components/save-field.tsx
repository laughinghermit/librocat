"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * One value a person edits in place (a library's name, their own): the
 * field at the form width, and Save beside it only once the value differs
 * from what is saved, so a screen at rest shows no dead button. Enter saves.
 */
export function SaveField({
  label,
  initial,
  pending,
  onSave,
  maxLength = 60,
}: {
  /** What the field holds, for a screen reader ("Library name"). */
  label: string;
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
      className="flex max-w-form gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && !pending) onSave(next);
      }}
    >
      <Input
        aria-label={label}
        value={value}
        maxLength={maxLength}
        onChange={(e) => setValue(e.target.value)}
        required
      />
      {changed && (
        <Button type="submit" variant="outline" disabled={pending}>
          Save
        </Button>
      )}
    </form>
  );
}
