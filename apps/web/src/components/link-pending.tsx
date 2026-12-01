"use client";

import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

/**
 * A link's quiet "on its way": a thin green line along the link's bottom
 * edge while the page it opens is coming (Next's useLinkStatus). Always in
 * the page and only its opacity changes, so nothing moves; it fades in
 * after 150ms, so a quick page never shows it, and holds still under
 * reduced motion. Put it inside a Link that is `relative`.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <PendingBar pending={pending} />;
}

/**
 * The same thin line for anything else on its way: a row whose concept is
 * coming before it opens (lazy-view.tsx). Inside a `relative` box.
 */
export function PendingBar({ pending, className }: { pending: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      data-slot="link-pending"
      data-pending={pending || undefined}
      className={cn(
        "pointer-events-none absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary opacity-0",
        "transition-opacity delay-150 duration-200 data-pending:opacity-100 motion-reduce:transition-none",
        className,
      )}
    />
  );
}
