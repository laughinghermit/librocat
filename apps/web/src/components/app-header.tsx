"use client";

import { LogOut, Settings } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { ButtonLink } from "@/components/button-link";
import { type LibraryItem, LibrarySwitcher } from "@/components/library-switcher";
import { LinkPending } from "@/components/link-pending";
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
import { authClient } from "@/lib/auth-client";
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
 * The dashboard's one bar: the library, its two places (the Library and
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
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2">
        {/* Its icon on the page's left edge: the ghost button's padding and border, taken back. */}
        <div className="-ml-2.75">
          <LibrarySwitcher libraries={libraries} selfHost={selfHost} />
        </div>
        <nav
          aria-label="Dashboard"
          className="order-last flex w-full flex-wrap gap-1 md:order-none md:w-auto"
        >
          {items.map((item) => (
            <ButtonLink
              key={item.href}
              href={item.href}
              prefetch={false}
              className="relative shrink-0"
              variant={isActive(item.href, pathname) ? "secondary" : "ghost"}
              aria-current={isActive(item.href, pathname) ? "page" : undefined}
            >
              <span data-slot="nav-label">{item.label}</span>
              <LinkPending />
            </ButtonLink>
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
        render={<Button variant="ghost" size="icon" className="ml-auto" aria-label="Account" />}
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
