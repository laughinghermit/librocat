"use client";

import Link from "next/link";
import { LinkPending, PendingBar } from "@/components/link-pending";
import { tabVariants } from "@/components/ui/tabs";
import { cn, quietFocus } from "@/lib/utils";

/**
 * A place in a nav of links (the top bar's, Settings' and the Library's
 * tabs), with the look of every tab (ui/tabs.tsx): the current one on a
 * pale pill. It shows a thin bar while its page comes; a mouse click
 * leaves no focus ring, the keyboard's does. Never prefetched: a request
 * each costs. `onClick` may switch in place instead (preventDefault).
 */
export function TabLink({
  href,
  current,
  className,
  onClick,
  pending,
  children,
}: {
  href: string;
  current: boolean;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  /** What it opens in place is on its way (a tab whose rows are read when first opened). */
  pending?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={current ? "page" : undefined}
      onPointerDown={quietFocus()}
      onClick={onClick}
      className={cn(tabVariants(), className)}
    >
      {children}
      {pending ? <PendingBar pending /> : <LinkPending />}
    </Link>
  );
}
