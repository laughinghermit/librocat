/**
 * What a Needs you item is called, what it asks, and where it opens. Pure.
 */
import { counted, hrefOf, needSlug } from "./explorer";
import type { Need } from "./librocat";
import { needHasPage } from "./location-url";
import { formatDate } from "./utils";

/**
 * What a Needs you item asks, in two or three words: one table for every
 * place that says it. A list row's What, a folder list's Needs you column,
 * and a concept page's notice ("Needs you: Possible duplicate") all read it.
 */
export const NEED_WORDS: Record<Need["kind"], string> = {
  date: "Review date",
  stale: "Still true?",
  synonym: "Same tag?",
  merge: "Possible duplicate",
  supersede: "Replace",
  deprecate: "Retire",
  gap: "Missed a question",
  add: "New concept",
  edit: "Edit",
  delete: "Delete",
  related: "See also",
  shelve: "Move",
};

/** What waits for an agent, in the same few words: a person's note, a question, a file. */
export const AGENT_WORDS = {
  note: "Note for agents",
  question: "No answer yet",
  file: "Not cited yet",
} as const;

/** A kind's word, for a place that knows only the kind (a folder list, a concept's notice). */
export const waitsWord = (kind: string) => NEED_WORDS[kind as Need["kind"]] ?? "Decide";

/** The notice on a concept something waits on: "Needs you: Edit". */
export const waitsLine = (kind: string) => `Needs you: ${waitsWord(kind)}`;

/**
 * An item's What, as its row says it: its kind's word, with the one
 * detail that makes the ask plain ("Review by Mar 2, 2027", "Move to
 * product", "3 changes").
 */
export function whatOf(p: Need): string {
  const changes = "changes" in p ? (p.changes ?? 1) : 1;
  if (isChange(p) && changes > 1) return counted(changes, "change");
  if (p.kind === "date" && p.target) return `Review by ${formatDate(p.target)}`;
  if (p.kind === "shelve" && p.target) return `Move to ${p.target}`;
  return waitsWord(p.kind);
}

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

/**
 * What an item is called: its concept's own title, with no prefix (its
 * What says the ask). A request of several changes is its own title; a
 * tag pair is its two tags.
 */
export function nameOf(p: Need, titles: Record<string, string>): string {
  if (p.kind === "synonym") return `${p.subject} → ${p.target}`;
  const parts = "parts" in p && p.parts ? p.parts : [];
  if (isChange(p) && parts.length > 1 && "title" in p && p.title) return p.title;
  return titles[p.subject] ?? parts[0]?.title ?? p.subject;
}

/** Said in an item's Decide cell to a member who can't decide it. */
export const ADMIN_DECIDES = "An Admin approves this";

/**
 * What an item's Decide cell holds for the person looking: `decide`, their
 * decision (theirs to approve, or their own request to withdraw);
 * `dismiss`, in the agent's own list (`agentList`), for who decides;
 * `who`, ADMIN_DECIDES, only to a member (not a Reader) who can't decide
 * a person's item; else nothing. Never `who` to someone who decides.
 */
export function decisionOf(
  p: { route: string; kind: string; yours?: boolean },
  viewer: { decides: boolean; reader: boolean; agentList?: boolean },
): "decide" | "dismiss" | "who" | null {
  if (p.route === "agent") {
    return viewer.agentList && viewer.decides && !isChange(p) ? "dismiss" : null;
  }
  if (viewer.decides || p.yours === true) return "decide";
  return viewer.reader ? null : "who";
}

/** Where a person's note for agents points: its concept, or its folder. */
export const noteHref = (target: { id?: string; dir?: string }) =>
  target.id
    ? hrefOf({ root: "concepts", file: target.id })
    : hrefOf({ root: "concepts", folder: target.dir });
