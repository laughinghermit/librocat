"use client";

import { sortByName } from "@librocat/core/order";

import { ChevronsUpDown, Library, Plug, Plus, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { switchLibrary } from "@/app/dashboard/library/actions";
import { LogoMark } from "@/components/brand";
import { ExportSubmenu } from "@/components/data-controls";
import { useLibraryDialogs } from "@/components/library-dialogs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { agentMark } from "@/lib/agent-policy";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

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
 * A row of the side bar's header or footer (shadcn's sidebar menu button,
 * `lg`): 48px, two lines beside a square mark, chevrons at its end. A menu's
 * trigger renders as it.
 */
export function SideRow({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-12 w-full min-w-0 items-center gap-2 rounded-md px-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60 data-popup-open:bg-muted",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Which library the dashboard shows, the side bar's header (shadcn's
 * sidebar-07 team switcher, on our own parts): one row with librocat's
 * mark, the library's name and, small and gray under it, its plan and
 * your role there. Open, every library with its plan and your role (full
 * names: the menu is as wide as they need), then Connect an agent (to this
 * library), Export this library (its parts beside it, as Settings ›
 * Library's Export), New library and, on Free, Upgrade. Switching changes the dashboard only; each agent keeps
 * the library its URL names.
 */
export function LibrarySwitcher({
  libraries,
  selfHost,
}: {
  libraries: LibraryItem[];
  selfHost: boolean;
}) {
  const router = useRouter();
  const dialogs = useLibraryDialogs();
  const [pending, start] = useTransition();
  const current = libraries.find((l) => l.current) ?? libraries[0];
  if (!current) return null;
  const go = (href: string) => router.push(href);
  // The row's second line: "Team · Admin".
  const under = [
    selfHost ? null : (PLAN[current.plan] ?? current.plan),
    current.role ? ROLE[current.role] : null,
  ]
    .filter(Boolean)
    .join(" · ");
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
          <SideRow
            disabled={pending}
            aria-label={`Library: ${current.name}`}
            {...agentMark("library.switch")}
          />
        }
      >
        {/* The brand in the dashboard: Libro's head, the library's square mark. */}
        <LogoMark className="size-8" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{current.name}</span>
          <span className="truncate text-xs text-muted-foreground">{under}</span>
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={4}
        className="w-auto max-w-lg min-w-(--anchor-width)"
      >
        {/* One of them is the library shown: a radio group, so its check is its state, not a picture. */}
        <DropdownMenuRadioGroup
          value={current.id}
          onValueChange={(id) => {
            if (typeof id === "string" && id !== current.id) pick(id);
          }}
        >
          <DropdownMenuLabel>Libraries</DropdownMenuLabel>
          {/* A to Z by name, the one order of names. */}
          {sortByName(libraries, (l) => l.name).map((l) => (
            <DropdownMenuRadioItem key={l.id} value={l.id} closeOnSelect>
              <Library />
              <span className="min-w-0 flex-1">{l.name}</span>
              <span className="flex shrink-0 gap-2 text-xs text-muted-foreground">
                {!selfHost && <span>{PLAN[l.plan] ?? l.plan}</span>}
                {l.role && ROLE[l.role] && <span>{ROLE[l.role]}</span>}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        {dialogs && (
          <DropdownMenuItem
            {...agentMark("connect.open")}
            onClick={() => void dialogs.connect.open()}
          >
            <Plug />
            Connect an agent
          </DropdownMenuItem>
        )}
        <ExportSubmenu />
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
