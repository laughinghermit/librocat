"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useContext, useState } from "react";

const CameFrom = createContext<string | null>(null);

/**
 * The address the person was on before this one (its path), for the list
 * they come back to: the row they came from is brought out (a file
 * explorer's way back up: Back, or the breadcrumb).
 */
export function CameFromProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [trail, setTrail] = useState<{ now: string; was: string | null }>({
    now: pathname,
    was: null,
  });
  if (trail.now !== pathname) setTrail({ now: pathname, was: trail.now });
  return <CameFrom value={trail.was}>{children}</CameFrom>;
}

/** The path the person came from, or null (none, or no shell around). */
export const useCameFrom = () => useContext(CameFrom);

/** Which of a list's rows the person came from: the one whose link is that path. Pure. */
export function cameFromRow(rows: readonly { key: string; href: string }[], from: string | null) {
  if (!from) return undefined;
  return rows.find((r) => r.href !== "" && r.href.split(/[?#]/)[0] === from)?.key;
}
