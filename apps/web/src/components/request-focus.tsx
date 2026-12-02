"use client";

import { useEffect, useState } from "react";
import { Here } from "@/components/explorer";

/** How long a section stays marked once the page has gone to it. */
const MARKED_MS = 1600;

/**
 * A change request's page, gone to one of its changes (`#<change id>`):
 * that section comes to the top and is marked for a moment, and the tree
 * selects its file in the request's folder. The address's fragment is all
 * it reads: on arriving, and when a link on the page changes it.
 */
export function RequestFocus({
  request,
  several,
  changes,
}: {
  request: string;
  /** A request of several is a folder in the tree; a request of one is its own file. */
  several: boolean;
  changes: string[];
}) {
  const [at, setAt] = useState<string | null>(null);
  const known = changes.join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: `known` stands for the changes
  useEffect(() => {
    let marked: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last: string | null = null;
    const read = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const now = changes.includes(id) ? id : null;
      if (now === last) return;
      last = now;
      setAt(now);
      marked?.removeAttribute("data-focused");
      clearTimeout(timer);
      const el = now ? document.getElementById(now) : null;
      if (!el) return;
      el.scrollIntoView({ block: "start" });
      el.setAttribute("data-focused", "");
      marked = el;
      timer = setTimeout(() => el.removeAttribute("data-focused"), MARKED_MS);
    };
    read();
    // A link to another section changes the address without an event of its own.
    const later = () => {
      setTimeout(read, 60);
      setTimeout(read, 400);
    };
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    document.addEventListener("click", later);
    return () => {
      window.removeEventListener("hashchange", read);
      window.removeEventListener("popstate", read);
      document.removeEventListener("click", later);
      clearTimeout(timer);
      marked?.removeAttribute("data-focused");
    };
  }, [known]);
  if (!several) return null;
  return at ? (
    <Here value={`part:${at}`} parent={`needs/approve/${request}`} />
  ) : (
    <Here value={`needs/approve/${request}`} parent="needs/approve" />
  );
}
