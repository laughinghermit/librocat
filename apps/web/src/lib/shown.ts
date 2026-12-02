/**
 * An agent's "show this in the dashboard" (convex/show.ts), as the
 * dashboard picks it up: what the toast says, and how often the tab asks
 * when it comes back to the front. Pure.
 */
import type { Location } from "./location-url";

export type Shown = { location: Location; by: string | null; at: number };

/** The least time between two asks, however often the tab comes back. */
export const SHOWN_APART = 10_000;

/** Whether the tab may ask again at `now`, having last asked at `last`. */
export const mayAsk = (last: number, now: number) => now - last >= SHOWN_APART;

/** "Claude Code showed you this"; "Your agent" when the pointer names none. */
export const shownWords = (by: string | null) => `${by?.trim() || "Your agent"} showed you this`;

/** One pointer is followed once, however many times the page is told of it. */
export const shownKey = (s: Shown) => `${s.at}`;
