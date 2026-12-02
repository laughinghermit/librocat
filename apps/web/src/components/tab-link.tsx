"use client";

import { LinkPending, PendingBar } from "@/components/link-pending";
import { NavLink } from "@/components/ui/nav-link";
import { tabVariants } from "@/components/ui/tabs";
import { cn, quietFocus } from "@/lib/utils";

/**
 * A place in a nav of links, with a tab's look (ui/tabs.tsx): `line` for a
 * page's tabs (the Library's, Settings'), the current one ruled under;
 * `pill` for the top bar's places, the current one on a pale pill. It
 * shows a thin bar while its page comes; a mouse click leaves no focus
 * ring, the keyboard's does. Never prefetched: a request
 * each costs. `onClick` may switch in place instead (preventDefault).
 */
export function TabLink({
  href,
  current,
  className,
  onClick,
  pending,
  variant = "line",
  children,
}: {
  href: string;
  current: boolean;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  /** What it opens in place is on its way (a tab whose rows are read when first opened). */
  pending?: boolean;
  variant?: "line" | "pill";
  children: React.ReactNode;
}) {
  return (
    <NavLink
      href={href}
      prefetch={false}
      aria-current={current ? "page" : undefined}
      onPointerDown={quietFocus()}
      onClick={onClick}
      className={cn(tabVariants({ variant }), className)}
    >
      {children}
      {pending ? <PendingBar pending /> : <LinkPending />}
    </NavLink>
  );
}
