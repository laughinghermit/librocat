"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "@/lib/toast";

/** The address of a place Libro sent the person to, saying so: `placeSaid` reads these, `LibroToast` says them. */
export const LIBRO_PARAMS = ["libro", "libro_in", "libro_also", "libro_read"] as const;

/**
 * Asked where something is, Libro takes the person there (search-pane.tsx)
 * and this says so once: "Libro: Rolling back a bad release is in
 * deploys/runbooks", with the concept that answers the question, when the
 * reply had one, as the toast's link. Then the words come off the address
 * (replaceState: nothing is read again), so a reload doesn't repeat it.
 */
export function LibroToast() {
  const params = useSearchParams();
  const pathname = usePathname();
  const title = params.get("libro");
  useEffect(() => {
    if (!title) return;
    const dir = params.get("libro_in");
    const also = params.get("libro_also");
    const read = params.get("libro_read");
    toast.success(`Libro: ${title} is ${dir ? `in ${dir}` : "here"}`, {
      id: `libro-${pathname}`,
      duration: 8000,
      ...(also && read
        ? { description: `${also} answers it.`, action: { label: "Read", href: read } }
        : {}),
    });
    const rest = new URLSearchParams(params);
    for (const p of LIBRO_PARAMS) rest.delete(p);
    const query = rest.size ? `?${rest}` : "";
    window.history.replaceState(null, "", `${pathname}${query}${window.location.hash}`);
  }, [title, params, pathname]);
  return null;
}
