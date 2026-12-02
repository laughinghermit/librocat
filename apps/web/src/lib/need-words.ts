/**
 * What a Needs you item is called and where it opens: for its row in the
 * pane and its row in the tree alike. Pure.
 */
import { counted, hrefOf, needSlug } from "./explorer";
import type { Need } from "./librocat";
import { needHasPage } from "./location-url";

/** What waits on a concept, as its page's one line names it. */
export const WAITS: Record<string, string> = {
  date: "a review date",
  stale: "a check: it's past its review date",
  synonym: "a tag pair",
  merge: "a possible duplicate",
  supersede: "a replacement",
  deprecate: "retiring",
  gap: "an unanswered question",
  add: "a new concept",
  edit: "an edit",
  delete: "a deletion",
  related: "a see-also link",
  shelve: "a move",
};

/** What waits on a concept, as a list's Needs you cell says it: "A move". */
export const waitsWord = (kind: string) => {
  const w = WAITS[kind] ?? "a decision";
  return w.charAt(0).toUpperCase() + w.slice(1);
};

/** Each kind of item in a person's words. */
export const NEED_KIND: Record<Need["kind"], string> = {
  date: "Needs a review date",
  stale: "Past its review date",
  synonym: "Two names for one tag",
  merge: "Possible duplicate",
  supersede: "Replaced by a newer concept",
  deprecate: "Ready to retire",
  gap: "Couldn't answer a question",
  add: "New concept",
  edit: "Edit",
  delete: "Deletion",
  related: "See also",
  shelve: "Move to a folder",
};

export const isChange = (p: { kind: string }) =>
  p.kind === "add" || p.kind === "edit" || p.kind === "delete";

/** The id an item opens by: a change request's request, the rest their own. */
export const itemId = (p: Need) => (isChange(p) && "request" in p && p.request ? p.request : p.id);

/**
 * An item's address: its own page when there's something to read before
 * deciding (location-url.ts needHasPage), else its group's list with its
 * row brought out (`?item=`).
 */
export const itemHref = (p: { kind: string; group: string; id: string; request?: string | null }) =>
  hrefOf({
    root: "needs",
    group: needSlug(p.group),
    item: isChange(p) && p.request ? p.request : p.id,
    row: !needHasPage(p.kind),
  });

/** What an item is called in a list: a request's title, else its kind and its concept. */
export function nameOf(p: Need, titles: Record<string, string>): string {
  if (p.kind === "synonym") return `${NEED_KIND.synonym}: ${p.subject} → ${p.target}`;
  if (isChange(p) && "title" in p && p.title && "changes" in p && (p.changes ?? 1) > 1) {
    return `${p.title} (${counted(p.changes ?? 1, "change")})`;
  }
  return `${NEED_KIND[p.kind]}: ${titles[p.subject] ?? p.subject}`;
}

/** Where a person's note for agents points: its concept, or its folder. */
export const noteHref = (target: { id?: string; dir?: string }) =>
  target.id
    ? hrefOf({ root: "concepts", file: target.id })
    : hrefOf({ root: "concepts", folder: target.dir });
