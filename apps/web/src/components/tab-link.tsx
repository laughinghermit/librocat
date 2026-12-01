import Link from "next/link";
import { LinkPending } from "@/components/link-pending";
import { tabVariants } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/**
 * A place in a nav of links (the top bar's, Settings' tabs), with the look
 * of every tab (ui/tabs.tsx): the current one on a pale pill. It shows a
 * thin bar while its page comes. Never prefetched: a request each costs.
 */
export function TabLink({
  href,
  current,
  className,
  children,
}: {
  href: string;
  current: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={current ? "page" : undefined}
      className={cn(tabVariants(), className)}
    >
      {children}
      <LinkPending />
    </Link>
  );
}
