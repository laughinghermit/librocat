"use client";

import { useSyncExternalStore } from "react";
import { dayOf, momentOf, paintZone, plainStampOf, stampOf } from "@/lib/timeline";

const subscribe = () => () => {};
let zone: string | undefined;
const zoneNow = () => {
  zone ??= Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone;
};

/** Whether this JavaScript knows a fixed-offset zone ("-05:00"); an older browser may not. */
function knows(z: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: z });
    return true;
  } catch {
    return false;
  }
}

/**
 * The zone a time is written in. The server can't know the viewer's: it
 * paints in UTC, or in the zone the address carries (History's `?tz=`,
 * minutes behind UTC), and the browser keeps that while it takes the
 * server's page over (so the two match); then, and on every screen
 * reached by a click from its first render, it is the viewer's own. So a
 * time is never blank: it shows the server's zone for a moment, then the
 * viewer's.
 */
export function useViewerZone(tz?: number): string {
  return useSyncExternalStore(subscribe, zoneNow, () => {
    const painted = paintZone(tz);
    return knows(painted) ? painted : "UTC";
  });
}

/**
 * The `<time>` every date is written in. Its words change once, when the
 * viewer's zone replaces the server's (`suppressHydrationWarning`: "today"
 * may differ near midnight); its figures are tabular, so the words around
 * it hardly move when they do.
 */
function Moment({ at, nowrap, children }: { at: number; nowrap?: boolean; children: string }) {
  return (
    <time
      dateTime={new Date(at).toISOString()}
      suppressHydrationWarning
      className={nowrap ? "whitespace-nowrap tabular-nums" : "tabular-nums"}
    >
      {children}
    </time>
  );
}

/**
 * A moment's date where the viewer is, as Stripe's portal and emails give
 * it: a plan ending at 02:00 UTC ends the evening before in the Americas.
 */
export function LocalDate({ at, tz }: { at: number; tz?: number }) {
  return <Moment at={at}>{dayOf(at, useViewerZone(tz))}</Moment>;
}

/** A moment with its day and time where the viewer is ("Nov 30, 2026, 2:14 pm"). */
export function LocalMoment({ at, tz }: { at: number; tz?: number }) {
  return <Moment at={at}>{momentOf(at, Date.now(), useViewerZone(tz))}</Moment>;
}

/** A moment's time of day where the viewer is ("2:14 pm"): History's rows, under their date. */
export function LocalTime({ at, tz }: { at: number; tz?: number }) {
  return (
    <Moment at={at} nowrap>
      {stampOf(at, true, Date.now(), useViewerZone(tz))}
    </Moment>
  );
}

/**
 * A row's day in a list's Changed column, where the viewer is: "2:14 pm"
 * today, else its date with its year ("Nov 28, 2026"), decided from the
 * same instant on the server and in the browser.
 */
export function Stamp({ at, tz }: { at: number; tz?: number }) {
  return (
    <Moment at={at} nowrap>
      {plainStampOf(at, Date.now(), useViewerZone(tz))}
    </Moment>
  );
}
