"use client";

import { MoreHorizontal } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { agentMark, type ControlId } from "@/lib/agent-policy";

/** A decision a row offers: its word, the server action that makes it, and its id for the agent bridge. */
export type NeedAction = {
  label: string;
  run: (form: FormData) => Promise<void>;
  control: ControlId;
  /** What the action's form carries (a review date). */
  fields?: Record<string, string>;
};

/**
 * A Needs you row's decisions, in the grid's last column: the one it
 * suggests as a button, the rest behind "⋯". Each is the same server
 * action the item's own page offers; the row leaves the list once made.
 */
export function NeedActions({ primary, more = [] }: { primary?: NeedAction; more?: NeedAction[] }) {
  const [pending, start] = useTransition();
  const run = (a: NeedAction) =>
    start(async () => {
      const form = new FormData();
      for (const [k, v] of Object.entries(a.fields ?? {})) form.set(k, v);
      await a.run(form);
    });
  return (
    <>
      {primary && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => run(primary)}
          {...agentMark(primary.control)}
        >
          {pending && <Spinner />}
          {primary.label}
        </Button>
      )}
      {more.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="More"
                disabled={pending}
                {...agentMark("library.row-menu")}
              />
            }
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-36">
            {more.map((a) => (
              <DropdownMenuItem key={a.label} {...agentMark(a.control)} onClick={() => run(a)}>
                {a.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}
