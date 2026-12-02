"use client";

import { LogOut, Search, Settings } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Brand } from "@/components/brand";
import { type LibraryItem, LibrarySwitcher } from "@/components/library-switcher";
import { TabLink } from "@/components/tab-link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { NavLink } from "@/components/ui/nav-link";
import { Kbd, useShortcut } from "@/components/ui/shortcut";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import { authClient } from "@/lib/auth-client";
import { SEARCH, searchHref } from "@/lib/explorer";
import { LIBRARY } from "@/lib/hrefs";
import { settingsNav } from "@/lib/site";

const under = (href: string, pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Whether a page is one of Settings' (its tabs, and a new library). */
export const inSettings = (pathname: string) =>
  settingsNav.some((t) => under(t.href, pathname)) || pathname === "/dashboard/library/new";

/** The slot the explorer puts the library's Add and Connect in (explorer.tsx): they need what its one call read. */
export const HEADER_ACTIONS = "library-actions";

/**
 * The dashboard's one bar: the brand (home to the Library), the library
 * selector, the search, what the open library offers (Add, Connect, from
 * the explorer), Settings, and you. It stays put while a person moves
 * around. On a phone the search and the library's actions are its second
 * line, and Settings is in the account menu.
 */
export function AppHeader({
  email,
  libraries,
  selfHost,
}: {
  email: string;
  libraries: LibraryItem[];
  selfHost: boolean;
}) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-10 shrink-0 border-b bg-background">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 px-4 py-2">
        <Brand href={LIBRARY} link={NavLink} className="shrink-0 gap-2 text-lg" />
        {/* The brand and the library are two things: a rule between them. */}
        <span aria-hidden className="h-5 w-px shrink-0 bg-border max-md:hidden" />
        <div className="min-w-0 max-md:flex-1">
          <LibrarySwitcher libraries={libraries} selfHost={selfHost} />
        </div>
        <div className="order-last flex w-full min-w-0 items-center gap-2 md:order-none md:w-auto md:flex-1 md:justify-end md:pl-4">
          <HeaderSearch />
          <div id={HEADER_ACTIONS} className="flex shrink-0 items-center gap-2 empty:hidden" />
        </div>
        <nav aria-label="Dashboard" className="ml-auto flex shrink-0 items-center gap-1 md:ml-0">
          <TabLink
            href="/dashboard/settings"
            current={inSettings(pathname)}
            variant="pill"
            className="max-md:hidden"
          >
            Settings
          </TabLink>
          <NavUser email={email} />
        </nav>
      </div>
    </header>
  );
}

/** Where the person was before the search's results: Escape goes back there. */
let before: string | null = null;

/**
 * The one search: what's typed is looked for when Enter is pressed, as
 * words, in one call that costs no credit; its results fill the explorer's
 * pane at an address of their own (`/dashboard/search?q=`). ⌘K or Ctrl K
 * comes here from anywhere; Escape clears it and returns to where the
 * person was. Nothing is asked while typing.
 */
function HeaderSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const searching = pathname === SEARCH;
  const asked = searching ? (params.get("q") ?? "") : "";
  const [text, setText] = useState(asked);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setText(asked), [asked]);
  useEffect(() => {
    if (!searching) before = `${pathname}${params.size ? `?${params}` : ""}`;
  }, [searching, pathname, params]);
  useShortcut(
    "mod+k",
    () => {
      input.current?.focus();
      input.current?.select();
    },
    { description: "Search this library" },
  );
  return (
    <search className="min-w-0 flex-1 md:max-w-xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const q = text.trim();
          if (q) start(() => router.push(searchHref(q)));
        }}
      >
        <InputGroup>
          <InputGroupAddon>{pending ? <Spinner /> : <Search />}</InputGroupAddon>
          <InputGroupInput
            ref={input}
            type="search"
            name="q"
            value={text}
            maxLength={300}
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Search this library"
            aria-label="Search this library"
            {...agentMark("library.search")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              setText("");
              if (searching) start(() => router.push(before ?? LIBRARY));
              else input.current?.blur();
            }}
          />
          <InputGroupAddon align="inline-end">
            <Kbd keys="mod+k" />
          </InputGroupAddon>
        </InputGroup>
      </form>
    </search>
  );
}

/** Who is signed in: settings, the account, and sign out. */
function NavUser({ email }: { email: string }) {
  const router = useRouter();
  const initial = (email[0] ?? "?").toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="Account" {...agentMark("account.menu")} />
        }
      >
        <Avatar size="sm">
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56" align="end" sideOffset={4}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block truncate">{email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="md:hidden"
            onClick={() => router.push("/dashboard/settings")}
          >
            <Settings />
            Settings
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push("/dashboard/account")}>
            <Settings />
            Account
          </DropdownMenuItem>
          <DropdownMenuItem
            {...agentMark("account.sign-out")}
            onClick={async () => {
              await authClient.signOut();
              router.push("/sign-in");
            }}
          >
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
