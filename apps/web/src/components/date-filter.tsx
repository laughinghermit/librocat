"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuCheckboxItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { agentMark } from "@/lib/agent-policy";
import { type DatePick, WHEN_WORDS, WHENS } from "@/lib/dates";

/** The viewer's minutes behind UTC now, which a pick carries so the server counts their days. */
const zone = () => new Date().getTimezoneOffset();

/**
 * The Date filter, the same on every Library tab (lib/dates.ts): Today,
 * This week, This month, This year and Custom, one ticked or none (ticking
 * the ticked one clears it). Custom puts the two days' fields beside the
 * Filter button (`DateFields`). The Filter menu's Date line.
 */
export function DateMenu({
  pick,
  onPick,
}: {
  pick: DatePick | null;
  onPick: (pick: DatePick | null) => void;
}) {
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger {...agentMark("library.filter")}>Date</DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {WHENS.map((w) => (
          <DropdownMenuCheckboxItem
            key={w}
            value={w}
            label={WHEN_WORDS[w]}
            checked={pick?.when === w}
            onCheckedChange={() => onPick(pick?.when === w ? null : { when: w, tz: zone() })}
          >
            {WHEN_WORDS[w]}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuCheckboxItem
          value="custom"
          label="Custom"
          checked={pick?.when === "custom"}
          // Ticked, the menu closes on the two fields it brought.
          closeOnSelect={pick?.when !== "custom"}
          onCheckedChange={() =>
            onPick(pick?.when === "custom" ? null : { when: "custom", tz: zone() })
          }
        >
          Custom
        </DropdownMenuCheckboxItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

/**
 * A custom range's two days, From and To (both included; either may be
 * empty), with the X that clears the date: where the date's chip would be,
 * while the pick is Custom. The browser's own date fields, so a phone
 * brings its date wheel; there the two fill the line, and unticking Custom
 * in the Filter clears them.
 */
export function DateFields({
  pick,
  onPick,
}: {
  pick: Extract<DatePick, { when: "custom" }>;
  onPick: (pick: DatePick | null) => void;
}) {
  const set = (key: "since" | "until", value: string) => {
    const next = { ...pick, tz: zone() };
    if (value) next[key] = value;
    else delete next[key];
    onPick(next);
  };
  return (
    <div className="flex items-center gap-1.5 text-sm text-muted-foreground max-sm:w-full">
      <Input
        type="date"
        aria-label="From"
        value={pick.since ?? ""}
        max={pick.until}
        onChange={(e) => set("since", e.target.value)}
        className="max-sm:flex-1 sm:w-auto"
        {...agentMark("library.date")}
      />
      <span className="max-sm:hidden">to</span>
      <Input
        type="date"
        aria-label="To"
        value={pick.until ?? ""}
        min={pick.since}
        onChange={(e) => set("until", e.target.value)}
        className="max-sm:flex-1 sm:w-auto"
        {...agentMark("library.date")}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Clear the dates"
        className="max-sm:hidden"
        onClick={() => onPick(null)}
        {...agentMark("library.chip")}
      >
        <X />
      </Button>
    </div>
  );
}
