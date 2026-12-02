"use client";

import { useSyncExternalStore } from "react";
import { momentOf, plainStampOf, stampOf } from "@/lib/timeline";
import { formatDate } from "@/lib/utils";

const subscribe = () => () => {};
let zone: string | undefined;
const zoneNow = () => {
  zone ??= Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone;
};

/**
 * The viewer's time zone, for the timeline's headings and every time shown
 * beside them (a row's, a History entry's). The server can't know it: it
 * renders in UTC, and so does the browser while it takes over the server's
 * page (so the two match); from then on, and on every screen reached by a
 * click, it is the browser's own from the first render.
 */
export function useViewerZone(): string {
  return useSyncExternalStore(subscribe, zoneNow, () => "UTC");
}

/** Whether this render knows where the viewer is: false on the server and while its page is taken over. */
function useLocal(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * A time the server wrote in UTC keeps its place but isn't shown until the
 * browser has put the viewer's own in it: no time is ever read in the
 * wrong zone, and nothing moves when the right one arrives.
 */
const hidden = (local: boolean) => (local ? undefined : "invisible");

/**
 * A moment's date where the viewer is, as Stripe's portal and emails give
 * it: a plan ending at 02:00 UTC ends the evening before in the Americas.
 */
export function LocalDate({ at }: { at: number }) {
  const local = useLocal();
  return (
    <time dateTime={new Date(at).toISOString()} className={hidden(local)}>
      {local ? new Date(at).toLocaleDateString("en-US", { dateStyle: "medium" }) : formatDate(at)}
    </time>
  );
}

/** A moment with its day and time where the viewer is ("Nov 30, 2:14 pm"). */
export function LocalMoment({ at }: { at: number }) {
  const zone = useViewerZone();
  return (
    <time dateTime={new Date(at).toISOString()} className={hidden(useLocal())}>
      {momentOf(at, Date.now(), zone)}
    </time>
  );
}

/** A moment's time of day where the viewer is ("2:14 pm"): History's rows, under their date. */
export function LocalTime({ at }: { at: number }) {
  const zone = useViewerZone();
  const local = useLocal();
  return (
    <time
      dateTime={new Date(at).toISOString()}
      className={local ? "whitespace-nowrap" : "invisible whitespace-nowrap"}
    >
      {stampOf(at, true, Date.now(), zone)}
    </time>
  );
}

/**
 * A row's day in the explorer's Changed column, where the viewer is:
 * "2:14 pm" today, else "Nov 28" ("Oct 22, 2025" before this
 * year).
 */
export function Stamp({ at }: { at: number }) {
  const zone = useViewerZone();
  const local = useLocal();
  return (
    <time
      dateTime={new Date(at).toISOString()}
      className={local ? "whitespace-nowrap" : "invisible whitespace-nowrap"}
    >
      {plainStampOf(at, Date.now(), zone)}
    </time>
  );
}
