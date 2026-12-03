import { askHref, searchHref } from "./explorer";

/**
 * What the header's search does with what's typed
 * (components/header-search.tsx): nothing here calls anything, and
 * nothing is asked while typing. The mode is the person's to choose with
 * Ask Libro, never guessed from the words. Pure.
 */

/** The field's two modes: a word search (free), or a question for Libro (one credit). */
export type EntryMode = "search" | "libro";

/** What the field says while empty, in each mode. */
export const PLACEHOLDER: Record<EntryMode, string> = {
  search: "Search",
  libro: "Ask Libro about this library",
};

/** The most a search or a question holds. */
export const ENTRY_MAX = 300;

/**
 * Where Enter goes: the results screen, searched by word, or with Libro's
 * answer over them (`tz`: the asker's minutes behind UTC, for "today" and
 * "last week"). Nothing to go to with nothing typed.
 */
export function entryHref(mode: EntryMode, text: string, tz = 0): string | null {
  const q = text.trim().slice(0, ENTRY_MAX);
  if (!q) return null;
  return mode === "libro" ? askHref(q, tz) : searchHref(q);
}

/** A question ready to ask from the empty field in Libro's mode; `fill`: it only starts the sentence, for the person to finish. */
export type Ready = { text: string; fill?: string };

export const READY: Ready[] = [
  { text: "What needs me?" },
  { text: "What changed this week?" },
  { text: "Who wrote the most this month?" },
  { text: "Where is…", fill: "Where is " },
];

/**
 * Whether the ready questions show: only in Libro's mode with nothing typed,
 * and only when asked for (`want`: Ask Libro pressed, or the list's own
 * open/close). The mode and the text are the ones in force now, not the ones
 * a handler closed over, so pressing Ask Libro opens the list in the same step.
 */
export function readyOpen(want: boolean, mode: EntryMode, text: string): boolean {
  return want && mode === "libro" && text === "";
}

/**
 * What Escape does in the field, in order: Libro's mode with nothing typed goes
 * back to Search; something typed is cleared; an empty Search field is left.
 */
export function escapeOf(mode: EntryMode, text: string): "search" | "clear" | "leave" {
  if (text) return "clear";
  return mode === "libro" ? "search" : "leave";
}
