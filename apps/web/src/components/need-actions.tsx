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
  /** Its full name when the word is short ("Set date" says which date): its tooltip and its name. */
  says?: string;
  /** What the action's form carries (a review date). */
  fields?: Record<string, string>;
};

/**
 * A Needs you row's decision, in the grid's `decide` column: two slots of
 * fixed widths, so every row's buttons start and end on the same lines.
 * The first holds the answer the row suggests, a button as wide as its
 * slot; the second the other answer, quiet (Reject, Dismiss; "⋯" when
 * there are several). A row whose one answer is Dismiss has it in the
 * second slot, where every other Dismiss is. Each is the same server
 * action the item's own page offers; the row leaves the list once made.
 * On a phone the buttons sit under the name, in the same order.
 */
export function NeedActions({ primary, more = [] }: { primary?: NeedAction; more?: NeedAction[] }) {
  const [pending, start] = useTransition();
  const run = (a: NeedAction) =>
    start(async () => {
      const form = new FormData();
      for (const [k, v] of Object.entries(a.fields ?? {})) form.set(k, v);
      await a.run(form);
    });
  const [other] = more;
  return (
    <>
      <span className={primary ? "flex w-24 shrink-0" : "w-24 shrink-0 max-md:hidden"}>
        {primary && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full"
            disabled={pending}
            title={primary.says}
            aria-label={primary.says}
            onClick={() => run(primary)}
            {...agentMark(primary.control)}
          >
            {pending && <Spinner />}
            {primary.label}
          </Button>
        )}
      </span>
      <span className="flex w-20 shrink-0 justify-start empty:max-md:hidden">
        {more.length === 1 && other && (
          <Button
            type="button"
            size="sm"
            variant="subtle"
            disabled={pending}
            onClick={() => run(other)}
            {...agentMark(other.control)}
          >
            {other.label}
          </Button>
        )}
        {more.length > 1 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  size="icon-sm"
                  variant="subtle"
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
      </span>
    </>
  );
}
