"use client";

import Link from "next/link";
import { LinkPending } from "@/components/link-pending";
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
  children,
}: {
  href: string;
  current: boolean;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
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
      <LinkPending />
    </Link>
  );
}
