"use client";

import { useEffect, useState } from "react";
import { momentOf, plainStampOf } from "@/lib/timeline";
import { formatDate } from "@/lib/utils";

/**
 * A moment's date where the viewer is, as Stripe's portal and emails give
 * it: a plan ending at 02:00 UTC ends the evening before in the Americas.
 * The server can't know the viewer's time zone, so it renders the UTC date
 * until the page loads.
 */
export function LocalDate({ at }: { at: number }) {
  const [text, setText] = useState(() => formatDate(at));
  useEffect(() => {
    setText(new Date(at).toLocaleDateString("en-US", { dateStyle: "medium" }));
  }, [at]);
  return <time dateTime={new Date(at).toISOString()}>{text}</time>;
}

/**
 * The viewer's time zone, for the timeline's headings and every time shown
 * beside them (a row's, a History entry's): UTC on the server and in the
 * first render (so hydration matches), the browser's own right after.
 */
export function useViewerZone(): string {
  const [zone, setZone] = useState("UTC");
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  return zone;
}

/** A moment with its day and time where the viewer is ("Nov 30, 2:14 pm"): UTC until the page loads. */
export function LocalMoment({ at }: { at: number }) {
  const zone = useViewerZone();
  return <time dateTime={new Date(at).toISOString()}>{momentOf(at, Date.now(), zone)}</time>;
}

/**
 * A row's day in the explorer's Changed column, where the viewer is:
 * "2:14 pm" today, "Yesterday", then "Nov 28" ("Oct 22, 2025" before this
 * year). UTC until the page loads.
 */
export function Stamp({ at }: { at: number }) {
  const zone = useViewerZone();
  return (
    <time dateTime={new Date(at).toISOString()} className="whitespace-nowrap">
      {plainStampOf(at, Date.now(), zone)}
    </time>
  );
}
