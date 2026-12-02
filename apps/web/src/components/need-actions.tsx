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
 * suggests as a button, then the other in a fixed slot at the row's end
 * (a quiet button, so the buttons line up down the column); "⋯" only when
 * there are two or more others. Each is the same server action the item's
 * own page offers; the row leaves the list once made.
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
      {more.length === 1 && more[0] && (
        <span className="flex w-20 shrink-0 justify-start">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => more[0] && run(more[0])}
            {...agentMark(more[0].control)}
          >
            {more[0].label}
          </Button>
        </span>
      )}
      {/* The same room on a row with one decision: the first buttons end on one line. */}
      {primary && more.length === 0 && <span aria-hidden="true" className="w-20 shrink-0" />}
      {more.length > 1 && (
        <span className="flex w-20 shrink-0 justify-start">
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
        </span>
      )}
    </>
  );
}
