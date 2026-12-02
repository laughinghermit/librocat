"use client";

import { NavLink } from "@/components/ui/nav-link";
import { useReportPending } from "@/components/ui/nav-progress";
import { tabVariants } from "@/components/ui/tabs";
import { agentMark, type ControlId } from "@/lib/agent-policy";
import { cn, quietFocus } from "@/lib/utils";

/**
 * A place in a nav of links, with a tab's look (ui/tabs.tsx): `line` for a
 * page's tabs (the Library's, Settings'), the current one ruled under;
 * `pill` for the top bar's places, the current one on a pale pill. It
 * shows a thin bar while its page comes; a mouse click leaves no focus
 * ring, the keyboard's does. Never prefetched: a request
 * each costs. `onClick` may switch in place instead (preventDefault).
 * `control`: its own id for the agent bridge, when it isn't a plain link
 * to a page (Concepts' Shelves and Recent).
 */
export function TabLink({
  href,
  current,
  className,
  onClick,
  pending,
  variant = "line",
  size,
  control,
  label,
  children,
}: {
  /** What a screen reader and a browser agent hear, when its word alone isn't enough. */
  label?: string;
  href: string;
  current: boolean;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  /** What it opens in place is on its way (a tab whose rows are read when first opened). */
  pending?: boolean;
  variant?: "line" | "pill";
  size?: "sm";
  control?: ControlId;
  children: React.ReactNode;
}) {
  // What it opens in place is on its way: the pane's progress line says so.
  useReportPending(Boolean(pending));
  return (
    <NavLink
      href={href}
      prefetch={false}
      aria-current={current ? "page" : undefined}
      aria-label={label}
      onPointerDown={quietFocus()}
      onClick={onClick}
      className={cn(tabVariants({ variant, size }), className)}
      {...(control ? agentMark(control) : {})}
    >
      {children}
    </NavLink>
  );
}
