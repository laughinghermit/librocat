"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/nav-button-link";
import type { LibraryTab } from "@/lib/library-tabs";
import { markRestore, readReturn } from "@/lib/return-to";

/** Where a detail page goes back to: a Library tab, by name, and its first page. */
export type Back = { tab: LibraryTab; label: string; href: string };

/**
 * A detail page's way back, the first thing above its title (PageHeader's
 * `back`): a quiet button with a left arrow and the tab's name ("Files",
 * "Concepts", "Needs you", "History"). It returns to the tab as it was
 * left, its page, order and search, when this browser tab remembers
 * (lib/return-to.ts); else to `href`, the tab's first page.
 */
export function BackLink({ tab, label, href }: Back) {
  const [to, setTo] = useState(href);
  useEffect(() => {
    const saved = readReturn(tab)?.href;
    if (saved) setTo(saved);
  }, [tab]);
  return (
    <ButtonLink
      href={to}
      variant="ghost"
      size="sm"
      prefetch={false}
      onClick={() => markRestore(tab)}
      className="-ml-2 self-start text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft />
      {label}
    </ButtonLink>
  );
}
