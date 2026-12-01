"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The least time between two refreshes, however often the tab comes back. */
const APART = 60_000;

/**
 * Fresh on return, not live: when the dashboard's tab comes back into view,
 * the screen re-reads its data in place (router.refresh: one request, the
 * page's own reads, no skeleton, the scroll kept), at most once a minute.
 * Nothing runs while the tab is away, and nothing polls.
 */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const back = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < APART) return;
      last = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [router]);
  return null;
}
