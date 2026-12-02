"use client";

import { Check, ChevronsUpDown, Library, Plus, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { switchLibrary } from "@/app/dashboard/library/actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { agentMark } from "@/lib/agent-policy";
import { toast } from "@/lib/toast";

export type LibraryItem = {
  id: string;
  name: string;
  plan: string;
  current: boolean;
  /** Your role in it (convex/workspaces.ts libraries): "owner", or the member's role. */
  role?: string;
};

const PLAN = { free: "Free", individual: "Individual", team: "Team" } as Record<string, string>;

/** A role as Team names it: the owner, an Admin, an Editor (`member`), a Reader. */
const ROLE = {
  owner: "Owner",
  admin: "Admin",
  member: "Editor",
  editor: "Editor",
  reader: "Reader",
} as Record<string, string>;

/**
 * Which library the dashboard shows, its own control in the top bar after
 * the brand: its name and plan; open, every library with its plan and your
 * role there, then New library and, on Free, Upgrade. Switching changes
 * the dashboard only; each agent keeps the library its URL names.
 */
export function LibrarySwitcher({
  libraries,
  selfHost,
}: {
  libraries: LibraryItem[];
  selfHost: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const current = libraries.find((l) => l.current) ?? libraries[0];
  if (!current) return null;
  const go = (href: string) => router.push(href);
  const pick = (id: string) =>
    start(async () => {
      const result = await switchLibrary(id);
      if (!result.ok) toast.error(result.error);
      else router.refresh();
    });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            disabled={pending}
            aria-label={`Library: ${current.name}`}
            {...agentMark("library.switch")}
          />
        }
      >
        <span className="max-w-24 truncate font-medium xs:max-w-30 sm:max-w-48">
          {current.name}
        </span>
        {!selfHost && (
          <span className="hidden font-normal text-muted-foreground sm:inline">
            {PLAN[current.plan] ?? current.plan}
          </span>
        )}
        <ChevronsUpDown className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={4} className="min-w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Libraries</DropdownMenuLabel>
          {libraries.map((l) => (
            <DropdownMenuItem key={l.id} onClick={() => !l.current && pick(l.id)}>
              <Library />
              <span className="min-w-0 flex-1 truncate">{l.name}</span>
              <span className="flex shrink-0 gap-2 text-xs text-muted-foreground">
                {!selfHost && <span>{PLAN[l.plan] ?? l.plan}</span>}
                {l.role && ROLE[l.role] && <span>{ROLE[l.role]}</span>}
              </span>
              <Check className={l.current ? undefined : "invisible"} />
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => go("/dashboard/library/new")}>
          <Plus />
          New library
        </DropdownMenuItem>
        {!selfHost && current.plan === "free" && (
          <DropdownMenuItem onClick={() => go("/dashboard/billing")}>
            <Sparkles />
            Upgrade
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
