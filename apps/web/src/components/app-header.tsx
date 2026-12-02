"use client";

import { LogOut, Settings } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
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
import { NavLink } from "@/components/ui/nav-link";
import { agentMark } from "@/lib/agent-policy";
import { authClient } from "@/lib/auth-client";
import { LIBRARY } from "@/lib/hrefs";
import { settingsNav } from "@/lib/site";

const under = (href: string, pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** What opens from the Library, and so is the Library's place in the bar. */
const LIBRARY_PAGES = [
  "/dashboard/concepts",
  "/dashboard/sources",
  "/dashboard/review",
  "/dashboard/libro",
  "/dashboard/connect",
];

/**
 * Each place over its pages: the Library with what opens from it (a
 * concept, a file, Needs you, a change request, Connect), and Settings
 * with its tabs and a new library.
 */
export const isActive = (href: string, pathname: string) => {
  if (href === "/dashboard") {
    return pathname === href || LIBRARY_PAGES.some((p) => under(p, pathname));
  }
  if (href === "/dashboard/settings") {
    return (
      settingsNav.some((t) => under(t.href, pathname)) || pathname === "/dashboard/library/new"
    );
  }
  return under(href, pathname);
};

/**
 * The dashboard's one bar: the brand (the mark and "librocat", home to the
 * Library), a rule, the library selector, its two places (the Library and
 * Settings), and you. It stays put while a person moves around: a click
 * keeps the screen on view until the next is ready, and the clicked place
 * shows a thin bar meanwhile (LinkPending). On a phone the places wrap
 * under it.
 */
export function AppHeader({
  items,
  email,
  libraries,
  selfHost,
}: {
  items: { href: string; label: string }[];
  email: string;
  libraries: LibraryItem[];
  selfHost: boolean;
}) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <div className="frame flex flex-wrap items-center gap-x-2 gap-y-1 py-2">
        <Brand href={LIBRARY} link={NavLink} className="shrink-0 gap-2 text-lg" />
        {/* The brand and the library are two things: a rule between them. */}
        <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
        <LibrarySwitcher libraries={libraries} selfHost={selfHost} />
        <nav
          aria-label="Dashboard"
          className="order-last flex w-full flex-wrap gap-1 md:order-none md:w-auto"
        >
          {items.map((item) => (
            <TabLink
              key={item.href}
              href={item.href}
              current={isActive(item.href, pathname)}
              variant="pill"
            >
              <span data-slot="nav-label">{item.label}</span>
            </TabLink>
          ))}
        </nav>
        <NavUser email={email} />
      </div>
    </header>
  );
}

/** Who is signed in: account settings and sign out. */
function NavUser({ email }: { email: string }) {
  const router = useRouter();
  const initial = (email[0] ?? "?").toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            aria-label="Account"
            {...agentMark("account.menu")}
          />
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
