/**
 * Ask Libro as the librarian's desk: "Libro reports and points, your agent
 * reads and writes, you approve." A question about the library itself (what
 * waits, what changed and who changed it, where something is, which shelf
 * something goes on, how much it holds, who wrote something) is answered
 * from the library's own records, by code; a question about what the
 * concepts say gets the concept and passage that answer it (ask.ts). Libro
 * never writes, and never reasons about content.
 *
 * One Jev request does it all (TypeSafe's speculative fan-out: every
 * question code might need, asked together; code keeps what applies),
 * classified hierarchically, the first level deciding the second applies:
 *
 *   - `library`, a two-option Choice: would Libro look in the library's log
 *     and queue (`log`), or in what its concepts say (`documents`)?
 *   - `report`, a Choice among the reports only, its premise stated
 *     ("Assume `question` asks for a report about the knowledge base's own
 *     records…"): needs, changed, where, shelf_for, stats, who. It has no
 *     "content" or "none" to grab; each option says what it isn't, with
 *     an example.
 *   - `answerable`, a yes/no: could any team's knowledge base answer it?
 *     `none` is its no, composed in `decide`, never an option.
 *   - the fills, a Choice each over candidates code supplies (the model
 *     can't pick what isn't offered), each with an explicit `unspecified`,
 *     its first option: `person` (the members with a name, me, someone
 *     else), `agent` (those connected), `when`, `shelf` (top folders and
 *     the folders word search found), `type`, and `group` (what kind of
 *     waiting, premised on a "needs" question).
 *   - `target`, which concept or folder it's about, with `target_stated`
 *     (TypeSafe's function-calling `stated`: does the question name one at
 *     all?); `shelf_for`: the shelving Choice (libro.ts shelveCriteria).
 *   - and Ask's own (ask.ts askQuestions): does each candidate answer, and
 *     which passage.
 *
 * Code composes them (`understand`, `decide`), turns the result into one
 * reader call (`planOf`), and the reader answers from records (`answer`),
 * reusing the explorer's and the dashboard's readers. Below the bars,
 * Libro answers as Ask always has, and says what it understood: it never
 * guesses silently.
 */

import { THESAURUS_ID } from "@librocat/core/library";
import { v } from "convex/values";
import { type Location, locationHref } from "../src/lib/location-url";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { appLabel } from "./apps";
import { agentWork, authorsHere, conceptsNamed, questionsOf, whoOf } from "./dashboard";
import { beneath, childFolders, dirOf, folderName, folderOf, needsByFolder } from "./folders";
import type { Evaluation, Question } from "./jev";
import { yes } from "./jev";
import { openShelf, type ShelfChoice, shelveCriteria } from "./libro";
import { roleIn } from "./membership";
import { readsCounted } from "./metered";
import * as model from "./model";
import { shelvesOf } from "./shelves";

const DAY = 86_400_000;

// ---- what Libro can be asked ---------------------------------------------------

export const INTENTS = [
  "content",
  "needs",
  "changed",
  "where",
  "shelf_for",
  "stats",
  "who",
  "none",
] as const;
export type Intent = (typeof INTENTS)[number];
/** The intents answered from records, by code. */
export const LIBRARIAN: readonly Intent[] = [
  "needs",
  "changed",
  "where",
  "shelf_for",
  "stats",
  "who",
];

export const WHENS = [
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "this_month",
  "last_30_days",
  "any",
] as const;
export type When = (typeof WHENS)[number];

export const GROUPS = [
  "approve",
  "merges",
  "retire",
  "confirm",
  "stale",
  "unanswered",
  "any",
] as const;
export type Group = (typeof GROUPS)[number];

export const TYPES = ["Decision", "Note", "any"] as const;

/** How sure Libro must be of the intent to act on it, and that the question is about the library. */
export const ACT = 0.6;
export const LIBRARY_YES = 0.6;
/** Under this, no team's knowledge base could answer it (`answerable`): Libro declines. */
export const NONE_BELOW = 0.3;
/**
 * TypeSafe's yes for a Noul: `locates` at this or more routes a "where" or
 * "shelf for" report even when `library` is under its bar (the question
 * names a place in the library; the concepts might also say how).
 */
export const LOCATES_YES = 0.7;
/** How sure of a fill to use it; below, it's "any". */
export const FILL = 0.5;
/** How sure of the concept or folder a question is about. */
export const TARGET = 0.5;
/** How sure of the shelf something belongs on (Libro's shelving files at 0.8; a pointer can say less). */
export const SHELF_FOR = 0.5;

/** The most rows a reply lists, revisions a "what changed" reads, and members, agents, folders offered. */
export const ROWS = 20;
export const CHANGED_SCAN = 200;
const MEMBERS_MAX = 50;
const AGENTS_MAX = 20;
const FOLDERS_OFFERED = 60;

// ---- the candidates code offers ------------------------------------------------

export type Member = { userId: string; name: string };
export type FolderOption = { path: string; about?: string; titles: string[] };
export type ConceptOption = { id: string; title: string; description: string };

export type Candidates = {
  members: Member[];
  /** The connected agents, by the app's name (apps.ts appLabel). */
  agents: string[];
  /** Top folders, then the folders word search found (deeper ones too). */
  folders: FolderOption[];
  /** Ask's candidates (word search's hits), in the same order. */
  concepts: ConceptOption[];
};

/** Is it the person asking, a member, someone not in the library, or anyone? */
export type PersonFill = { userId: string; name: string } | "me" | "other";

const quoted = (s: string) => `"${s.replace(/"/g, "'")}"`;
const folderWords = (f: FolderOption) =>
  `the ${quoted(f.path)} folder${f.about ? `: ${f.about}` : ""}`;

/** What Jev reads besides Ask's concepts: the folders, for `library` and `target`. Pure. */
export const librarianState = (c: Candidates) => ({
  folders: c.folders.map((f) => ({ path: f.path, ...(f.about ? { about: f.about } : {}) })),
});

/** The shelves `shelf_for` offers: the top folders, each with what word search found on it. Pure. */
export const shelvesFor = (c: Candidates): ShelfChoice[] =>
  c.folders
    .filter((f) => !f.path.includes("/"))
    .map((f) => ({
      shelf: f.path,
      titles: f.titles.slice(0, 3),
      ...(f.about ? { about: f.about } : {}),
    }));

/**
 * Every question of the librarian's desk, besides Ask's own (ask.ts
 * askQuestions), asked in the same request. Hierarchical: `library`
 * decides whether the question is about the library's records at all, and
 * the `report` Choice, its premise stated, picks among the reports only:
 * it has no "content" or "none" to grab. A question no team's knowledge
 * base could answer is `answerable`'s no. Every fill has an explicit
 * `unspecified`, its default. Pure.
 */
export function librarianQuestions(c: Candidates): Record<string, Question> {
  const q: Record<string, Question> = {
    library: {
      type: "choice",
      instructions:
        "`question` was typed into the ask box of a team's knowledge base, to Libro, its " +
        "librarian, who keeps the knowledge base's log and its queue: every document (a " +
        "concept) written, edited, or added, by whom and when; everything waiting for someone " +
        "(approvals, duplicates to merge, documents to retire or past their review date, " +
        "questions nothing answers); and the folders, listed in `folders`. " +
        "Where would Libro look to answer `question`?",
      criteria: {
        log:
          "in the log or the queue: which documents were written, edited, or added, by whom or " +
          "when; what waits for someone (approvals, duplicates or merges, documents to retire " +
          "or review, unanswered questions); where a document or folder is kept; which folder " +
          "something should go in; how many documents there are; who wrote a document. E.g. " +
          "'What did Sam change on Monday?', 'Anything for me to approve?', 'Which folder " +
          "holds the API guide?'",
        documents:
          "in what the documents say about the team's work, systems, people, or decisions, or " +
          "nowhere in the knowledge base; not a question about the documents themselves (their " +
          "authors, dates, duplicates, folders, or numbers). E.g. 'How do we deploy?', 'Who is on the support " +
          "rota?', 'Why did we pick Postgres?'",
      },
    },
    report: {
      type: "choice",
      instructions:
        "Assume `question` asks for a report about the knowledge base's own records, not about " +
        "what its documents say. Which report does it ask for?",
      criteria: {
        needs:
          "what is waiting: changes waiting for approval, duplicate documents to merge, " +
          "documents to retire or confirm, documents past their review date, questions no " +
          "document answers, files no document cites. Not what already changed. For example: " +
          "'What needs my review?'",
        changed:
          "what was added, edited, or renamed: a list of changes, possibly by one person or " +
          "agent, in a time period, in a folder, or of one kind of document. Not what is " +
          "waiting, and not who did the most. For example: 'What did Ana write this week?'",
        where:
          "where one existing document or folder, described in other words, is kept. Not " +
          "where a new thing should go. For example: 'Where are the notes on the API?'",
        shelf_for:
          "which existing folder a new or described thing should be filed in. Not where an " +
          "existing document already is. For example: 'Which folder should a note on X go in?'",
        stats:
          "numbers and rankings: how many documents, decisions, or files, how much is waiting, " +
          "how active the knowledge base or one folder is, which person or agent wrote or " +
          "changed the most. For example: 'How big is the library?', 'Who has been busiest " +
          "lately?'",
        who:
          "which person or agent wrote or edited one particular document, or writes in one " +
          "folder. Not a list of changes, and not who wrote the most overall. For example: " +
          "'Who wrote the X guide?'",
      },
    },
    locates: {
      type: "boolean",
      instructions:
        "Does `question` ask where in the knowledge base a document or folder is kept, or " +
        "which folder a document should be filed in, rather than where something is in the " +
        "world, the product, or the team's systems, or how to do something?",
      criteria: {
        true:
          "it asks for a place in the knowledge base, e.g. 'Where's the deploy checklist?', " +
          "'Which folder are the hiring notes in?', 'Where should a note on caching go?'",
        false:
          "it asks something else, e.g. 'Where do we host the database?', 'Where is the " +
          "office?', 'How do I deploy?', 'What changed today?'",
      },
    },
    answerable: {
      type: "boolean",
      instructions:
        "Could a team's knowledge base answer `question`: either what its notes, decisions, " +
        "and runbooks say about the team's work, or its own records (edits, authors, folders, counts)?",
      criteria: {
        true:
          "a question a team's documents or their records could answer, even if this team's " +
          "don't, e.g. 'What is our support rotation?', 'What is our refund policy?'",
        false:
          "a request to create something, small talk, or a question about the outside world " +
          "that no team document would hold, e.g. 'Write a haiku', 'What is the score of the game?'",
      },
    },
    when: {
      type: "choice",
      instructions: "What period of time does `question` name?",
      criteria: {
        unspecified: "not specified: `question` names no time",
        today: "today",
        yesterday: "yesterday",
        this_week: "this week, since Monday",
        last_week: "last week: the week before this one",
        this_month: "this month, since its first day",
        last_30_days: "lately, recently, or the last 30 days",
      },
    },
    type: {
      type: "choice",
      instructions: "Which kind of document does `question` name?",
      criteria: {
        unspecified: "not specified: `question` names no kind of document",
        Decision: "decisions: records of what was chosen, and why",
        Note: "notes: documents that aren't decisions",
      },
    },
    group: {
      type: "choice",
      instructions:
        "Assume `question` asks what is waiting in the knowledge base. Which kind of waiting does it name?",
      criteria: {
        unspecified: "not specified: it names no kind, or asks about everything waiting",
        approve: "changes an agent wrote that wait for someone to approve them",
        merges: "duplicates: documents that say the same thing, or merges to check",
        retire: "documents that look replaced or no longer true, to retire",
        confirm:
          "suggestions waiting for a yes: review dates, see-also links, tags, where a document belongs",
        stale: "documents past their review date, or out of date, to check",
        unanswered: "questions nobody's documents answer, or files no document cites yet",
      },
    },
  };
  const person: Record<string, string> = {
    unspecified: "not specified: `question` names no person",
  };
  c.members.forEach((m, i) => {
    person[`m${i}`] = `${m.name}, a member of this knowledge base`;
  });
  person.me = "the person asking: I, me, my, mine";
  person.other = "a named person who is not one of these members";
  q.person = {
    type: "choice",
    instructions:
      "Which person does `question` name as the one who wrote, changed, or did something?",
    criteria: person,
  };
  const agent: Record<string, string> = {
    unspecified: "not specified: `question` names no AI app",
  };
  c.agents.forEach((a, i) => {
    agent[`a${i}`] = `${a}, an AI app`;
  });
  q.agent = {
    type: "choice",
    instructions: "Which AI app does `question` name as the one that wrote or changed something?",
    criteria: agent,
  };
  const shelf: Record<string, string> = {
    unspecified: "not specified: `question` names no folder, or means the whole knowledge base",
  };
  c.folders.forEach((f, i) => {
    shelf[`f${i}`] = folderWords(f);
  });
  q.shelf = {
    type: "choice",
    instructions: "Which folder does `question` limit itself to?",
    criteria: shelf,
  };
  const target: Record<string, string> = {};
  c.concepts.forEach((x, i) => {
    target[`c${i}`] =
      `the single document titled ${quoted(x.title)}${x.description ? `: ${x.description}` : ""}`;
  });
  c.folders.forEach((f, i) => {
    target[`f${i}`] = `${folderWords(f)}, a folder of many documents`;
  });
  if (c.concepts.length + c.folders.length > 0) {
    target.none = "none of these";
    q.target = {
      type: "choice",
      instructions:
        "Which one document or folder does `question` ask about? A question about one named " +
        "document (a runbook, a guide, a note) means that document, not the folder it sits in; " +
        "a question about an area or a topic's notes means the folder.",
      criteria: target,
    };
    q.target_stated = {
      type: "boolean",
      instructions:
        "Does `question` name one particular document or folder (by its title, its subject, " +
        "or a description), rather than a kind of document, a person, a time, or nothing?",
      criteria: {
        true: "it names one document or folder, e.g. 'the deploy checklist', 'our hiring notes'",
        false: "it names none, e.g. 'What changed this week?', 'How many decisions do we have?'",
      },
    };
  }
  const shelves = shelvesFor(c);
  if (shelves.length > 0) {
    q.shelf_for = {
      type: "choice",
      instructions:
        "A shelf holds one project or area of this library. Which shelf does the thing " +
        "`question` describes belong on? Judge by the area its subject is part of, not by " +
        "shared words.",
      criteria: shelveCriteria(shelves),
    };
  }
  return q;
}

// ---- reading Jev's answers -----------------------------------------------------

/** A Choice's likeliest option and its probability; null when it wasn't answered. Pure. */
export function topOf(e: Evaluation, id: string): { key: string; p: number } | null {
  const a = e.answers[id];
  if (a?.type !== "choice") return null;
  const ranked = Object.entries(a.probabilities ?? {}).sort((x, y) => y[1] - x[1]);
  const [key, p] = ranked[0] ?? [a.choice, 1];
  return { key: key ?? a.choice, p: p ?? 0 };
}

/** A Choice option's probability; 0 when it wasn't answered. Pure. */
export function probabilityOf(e: Evaluation, id: string, key: string): number {
  const a = e.answers[id];
  return a?.type === "choice" ? (a.probabilities?.[key] ?? (a.choice === key ? 1 : 0)) : 0;
}

/** What a question's answers say, before deciding: each part with how sure. */
export type Understanding = {
  /** The report it asks for, if it asks for one (`report`, premised on `library`). */
  intent: { key: Intent; p: number };
  /** P(the question is about the library's records): `library`'s `log`. */
  library: number;
  /** P(a team's knowledge base could answer it at all). */
  answerable: number;
  /** P(it asks where in the library something is, or goes): `locates`. */
  locates?: number;
  person?: PersonFill;
  agent?: string;
  when?: When;
  shelf?: string;
  type?: "Decision" | "Note";
  group?: Group;
  target?: { kind: "concept"; id: string; title: string } | { kind: "folder"; path: string };
  shelfFor?: { path: string; p: number };
};

/** The question's report and fills, from Jev's answers: each fill at FILL or more, else left out. Pure. */
export function understand(e: Evaluation, c: Candidates): Understanding {
  const top = (id: string) => {
    const t = topOf(e, id);
    return t && t.p >= FILL && t.key !== "unspecified" ? t.key : null;
  };
  const it = topOf(e, "report");
  const intent =
    it && LIBRARIAN.includes(it.key as Intent)
      ? { key: it.key as Intent, p: it.p }
      : { key: "content" as Intent, p: 0 };
  const has = (id: string) => e.answers[id]?.type === "boolean";
  const u: Understanding = {
    intent,
    library: probabilityOf(e, "library", "log"),
    answerable: has("answerable") ? yes(e, "answerable") : 1,
  };
  if (has("locates")) u.locates = yes(e, "locates");
  const person = top("person");
  if (person === "me" || person === "other") u.person = person;
  else if (person?.startsWith("m")) {
    const m = c.members[Number(person.slice(1))];
    if (m) u.person = m;
  }
  const agent = top("agent");
  if (agent?.startsWith("a")) {
    const a = c.agents[Number(agent.slice(1))];
    if (a) u.agent = a;
  }
  const when = top("when");
  if (when && (WHENS as readonly string[]).includes(when) && when !== "any") u.when = when as When;
  const shelf = top("shelf");
  if (shelf?.startsWith("f")) {
    const f = c.folders[Number(shelf.slice(1))];
    if (f) u.shelf = f.path;
  }
  const type = top("type");
  if (type === "Decision" || type === "Note") u.type = type;
  const group = top("group");
  if (group && (GROUPS as readonly string[]).includes(group) && group !== "any") {
    u.group = group as Group;
  }
  const target = topOf(e, "target");
  if (target && target.p >= TARGET && yes(e, "target_stated") >= TARGET) {
    const i = Number(target.key.slice(1));
    const concept = target.key.startsWith("c") ? c.concepts[i] : undefined;
    const folder = target.key.startsWith("f") ? c.folders[i] : undefined;
    if (concept) u.target = { kind: "concept", id: concept.id, title: concept.title };
    else if (folder) u.target = { kind: "folder", path: folder.path };
  }
  const sf = topOf(e, "shelf_for");
  if (sf && /^s\d+$/.test(sf.key)) {
    const s = shelvesFor(c)[Number(sf.key.slice(1))];
    if (s && sf.p >= SHELF_FOR) u.shelfFor = { path: s.shelf, p: sf.p };
  }
  return u;
}

/**
 * What Libro does with a question, decided in order: a librarian's report
 * when it's about the library's records (LIBRARY_YES) and the report is
 * clear (ACT); a "where" or "shelf for" report, clear, when the question
 * asks for a place in the library (`locates` at LOCATES_YES), whatever
 * `library` says; `none` when no team's knowledge base could answer it
 * (`answerable` under NONE_BELOW), it isn't about the records, and no
 * concept answers (`contentBest`, Ask's likeliest, under ask.ts MAYBE);
 * else Ask's answer, as before. Pure.
 */
export function decide(
  u: Understanding,
  contentBest: number,
  maybe = 0.3,
): { intent: Intent; p: number } {
  const { key, p } = u.intent;
  if (u.library >= LIBRARY_YES && LIBRARIAN.includes(key) && p >= ACT) {
    return { intent: key, p: Math.min(p, u.library) };
  }
  // A place in the library, asked for in so many words: "where is the
  // rollback runbook?" is `where` even though a concept could say how.
  const place = key === "where" || key === "shelf_for";
  if (place && p >= ACT && u.library < LIBRARY_YES && (u.locates ?? 0) >= LOCATES_YES) {
    return { intent: key, p: Math.min(p, u.locates ?? 0) };
  }
  if (u.answerable < NONE_BELOW && u.library < LIBRARY_YES && contentBest < maybe) {
    return { intent: "none", p: 1 - u.answerable };
  }
  return { intent: "content", p: Math.max(0, 1 - u.library) };
}

// ---- time ----------------------------------------------------------------------

/**
 * A time range where the person is (`offset`: minutes east of UTC, as
 * explorer.history takes it): from `since` (included) to `until` (not), and
 * the day when it is one. Weeks start on Monday. Pure.
 */
export function rangeOf(
  when: When | undefined,
  now = Date.now(),
  offset = 0,
): { since?: number; until?: number; day?: string } {
  const shift = offset * 60_000;
  const today = Math.floor((now + shift) / DAY) * DAY;
  const utc = (local: number) => local - shift;
  const iso = (local: number) => new Date(local).toISOString().slice(0, 10);
  const weekday = (new Date(today).getUTCDay() + 6) % 7;
  switch (when) {
    case "today":
      return { since: utc(today), until: utc(today + DAY), day: iso(today) };
    case "yesterday":
      return { since: utc(today - DAY), until: utc(today), day: iso(today - DAY) };
    case "this_week":
      return { since: utc(today - weekday * DAY) };
    case "last_week":
      return { since: utc(today - (weekday + 7) * DAY), until: utc(today - weekday * DAY) };
    case "this_month": {
      const d = new Date(today);
      return { since: utc(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)) };
    }
    case "last_30_days":
      return { since: now - 30 * DAY };
    default:
      return {};
  }
}

/** A clamp on an asker's offset, as explorer.history clamps it. Pure. */
export const offsetOf = (offset?: number) =>
  Math.max(-14 * 60, Math.min(14 * 60, Math.round(offset ?? 0)));

// ---- what Libro understood, for the person -------------------------------------

const WHEN_WORDS: Record<When, string> = {
  today: "today",
  yesterday: "yesterday",
  this_week: "this week",
  last_week: "last week",
  this_month: "this month",
  last_30_days: "in the last 30 days",
  any: "",
};
const INTENT_WORDS: Record<Intent, string> = {
  content: "a question for the concepts",
  needs: "what waits",
  changed: "changes",
  where: "where something is",
  shelf_for: "which shelf it belongs on",
  stats: "the library's numbers",
  who: "who wrote it",
  none: "not something the library answers",
};
const GROUP_WORDS: Record<Group, string> = {
  approve: "changes to approve",
  merges: "likely duplicates",
  retire: "concepts to retire",
  confirm: "what Libro found, to confirm",
  stale: "concepts past their review date",
  unanswered: "questions and files waiting for an agent",
  any: "what waits",
};

/** What Libro understood, as the reply carries it: the intent, the fills it used, how sure. */
export type Understood = {
  intent: Intent;
  probability: number;
  person?: string;
  agent?: string;
  when?: When;
  shelf?: string;
  type?: string;
  group?: Group;
  /** "changes by Maya, last week": for "Libro understood: …". */
  line: string;
};

const round = (p: number) => Math.round(p * 100) / 100;

/** The reply's `understood`, from the decision and the fills that apply to it. Pure. */
export function understoodOf(
  u: Understanding,
  d: { intent: Intent; p: number },
  scope?: string,
): Understood {
  const out: Understood = { intent: d.intent, probability: round(d.p), line: "" };
  const uses = (k: "person" | "agent" | "when" | "shelf" | "type" | "group") =>
    ({
      person: ["changed", "who"],
      agent: ["changed", "who"],
      when: ["changed", "stats"],
      shelf: ["changed", "needs", "stats"],
      type: ["changed"],
      group: ["needs"],
    })[k].includes(d.intent);
  if (uses("person") && u.person) {
    out.person =
      u.person === "me"
        ? "you"
        : u.person === "other"
          ? "someone not in this library"
          : u.person.name;
  }
  if (uses("agent") && u.agent) out.agent = u.agent;
  if (uses("when") && u.when) out.when = u.when;
  const shelf = (uses("shelf") && u.shelf) || scope;
  if (shelf && d.intent !== "content" && d.intent !== "none") out.shelf = shelf;
  if (uses("type") && u.type) out.type = u.type;
  if (uses("group") && u.group) out.group = u.group;
  const parts = [d.intent === "needs" && u.group ? GROUP_WORDS[u.group] : INTENT_WORDS[d.intent]];
  if (out.type) parts[0] = `${parts[0]} to ${out.type === "Decision" ? "decisions" : "notes"}`;
  if (out.person) parts.push(`by ${out.person}`);
  if (out.agent) parts.push(`${out.person ? "with" : "by"} ${out.agent}`);
  if (out.shelf) parts.push(`in ${out.shelf}`);
  const line = parts.join(" ");
  out.line = out.when ? `${line}, ${WHEN_WORDS[out.when]}` : line;
  return out;
}

// ---- the plan: one reader call -------------------------------------------------

export type Plan =
  | { reader: "content" }
  | { reader: "none"; hint: string }
  | { reader: "needs"; group: Group; shelf?: string }
  | {
      reader: "history";
      since?: number;
      until?: number;
      day?: string;
      userId?: string;
      agent?: string;
      shelf?: string;
      type?: string;
      title: string;
    }
  | { reader: "place"; target: NonNullable<Understanding["target"]> }
  | { reader: "words"; title: string }
  | { reader: "shelf_for"; path: string }
  | { reader: "stats"; shelf?: string; since: number; until?: number }
  | { reader: "who"; id: string; title: string };

export const NOT_A_MEMBER =
  "Libro doesn't know that person: no member of this library goes by that name.";
export const NOT_THE_LIBRARY =
  "That isn't something Libro can answer from this library. Libro answers what its concepts " +
  "say, and reports on the library itself: what waits, what changed, where things are, who " +
  "wrote them, and its numbers.";

/**
 * Which reader answers, with what: the intent and its fills turned into one
 * call. `scope` is a shelf the caller passed (`ask`'s `shelf`); `me` the
 * asker's id. Pure.
 */
export function planOf(
  intent: Intent,
  u: Understanding,
  opts: { now?: number; offset?: number; me?: string; scope?: string } = {},
): Plan {
  const now = opts.now ?? Date.now();
  const shelf = u.shelf ?? opts.scope;
  const person =
    u.person === "me" ? opts.me : u.person && u.person !== "other" ? u.person.userId : undefined;
  switch (intent) {
    case "content":
      return { reader: "content" };
    case "none":
      return { reader: "none", hint: NOT_THE_LIBRARY };
    case "needs":
      return { reader: "needs", group: u.group ?? "any", ...(shelf ? { shelf } : {}) };
    case "changed": {
      if (u.person === "other") return { reader: "none", hint: NOT_A_MEMBER };
      const r = rangeOf(u.when, now, opts.offset);
      return {
        reader: "history",
        ...r,
        ...(person ? { userId: person } : {}),
        ...(u.agent ? { agent: u.agent } : {}),
        ...(shelf ? { shelf } : {}),
        ...(u.type ? { type: u.type } : {}),
        title: "What changed",
      };
    }
    case "where":
      return u.target
        ? { reader: "place", target: u.target }
        : { reader: "words", title: "Libro isn't sure which one you mean: these match your words" };
    case "shelf_for":
      return u.shelfFor
        ? { reader: "shelf_for", path: u.shelfFor.path }
        : {
            reader: "none",
            hint: "Libro can't tell which shelf that belongs on. The library's shelves are under Concepts.",
          };
    case "stats": {
      const r = rangeOf(u.when ?? "last_30_days", now, opts.offset);
      return {
        reader: "stats",
        since: r.since ?? now - 30 * DAY,
        ...(r.until ? { until: r.until } : {}),
        ...(shelf ? { shelf } : {}),
      };
    }
    case "who": {
      if (u.person === "other") return { reader: "none", hint: NOT_A_MEMBER };
      if (u.target?.kind === "concept") {
        return { reader: "who", id: u.target.id, title: u.target.title };
      }
      if (u.target?.kind === "folder") {
        return { reader: "history", shelf: u.target.path, title: `Who wrote in ${u.target.path}` };
      }
      return { reader: "words", title: "Who wrote what matches your words" };
    }
  }
}

// ---- replies -------------------------------------------------------------------

/** One row of a list: a concept (`id`), a folder (`path`), a kept file (`source`), or a question. */
export type Row = {
  id?: string;
  path?: string;
  source?: string;
  title: string;
  dir: string;
  updatedAt: number | null;
  by: string | null;
  client: string | null;
  why?: string;
  /** Its address on the dashboard (src/lib/location-url.ts). */
  link: string;
};

export type List = {
  title: string;
  rows: Row[];
  total: number;
  more?: true;
  link: string;
  to: Location;
};
export type Place = {
  id?: string;
  path?: string;
  title: string;
  dir: string;
  link: string;
  to: Location;
};
export type Fact = { label: string; value: string | number; link?: string };
export type Stats = { title: string; facts: Fact[] };

/** What a librarian's report returns (ask.ts adds it to Ask's reply). */
export type Report =
  | { kind: "list"; list: List }
  | { kind: "place"; place: Place }
  | { kind: "stats"; stats: Stats }
  | { kind: "none"; hint: string; link?: string };

const at = (to: Location) => ({ link: locationHref(to), to });
const conceptLink = (id: string) => locationHref({ root: "concepts", file: id });

/** Needs you's address for a kind of waiting. Pure. */
export function needsLocation(group: Group): Location {
  const slug = (
    {
      approve: "approve",
      merges: "merges",
      retire: "retire",
      confirm: "confirm",
      stale: "agent",
      unanswered: "agent",
      any: undefined,
    } as const
  )[group];
  return slug ? { root: "needs", group: slug } : { root: "needs" };
}

/** Whether an item on the open shelf is of a kind of waiting. Pure. */
export function inGroup(
  item: { kind: string; route: string; group: string },
  group: Group,
): boolean {
  switch (group) {
    case "approve":
      return item.route === "person" && item.group === "approve_change";
    case "merges":
      return item.kind === "merge" || item.kind === "supersede";
    case "retire":
      return item.route === "person" && item.group === "retire";
    case "confirm":
      return item.route === "person" && item.group === "confirm";
    case "stale":
      return item.kind === "stale";
    case "unanswered":
      return false;
    case "any":
      return item.route === "person";
  }
}

/**
 * A list: its first ROWS rows, how many in all (`total`, when more were
 * counted than built), and whether there are more than it shows or read. Pure.
 */
export function listOf(
  title: string,
  rows: Row[],
  to: Location,
  opts: { total?: number; capped?: boolean } = {},
): List {
  const total = Math.max(opts.total ?? 0, rows.length);
  return {
    title,
    rows: rows.slice(0, ROWS),
    total,
    ...(total > ROWS || opts.capped ? { more: true as const } : {}),
    ...at(to),
  };
}

const REVISION_WORDS: Record<string, string> = {
  create: "wrote it",
  update: "changed it",
  rename: "moved it",
  index: "cataloged it",
};

// ---- the candidates, read ------------------------------------------------------

/**
 * The members with a name (an email never goes to the model), the connected
 * agents by app, the top folders (or shelves, for a library whose folders
 * aren't built), and the folders the word hits sit in, each with the hits'
 * titles on it. A few indexed reads.
 */
export async function candidatesOf(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  concepts: ConceptOption[],
): Promise<Candidates> {
  const who = await authorsHere(ctx, ws);
  const members = who
    .filter((p) => p.kind === "person" && p.name && !p.name.includes("@") && p.name !== "Someone")
    .slice(0, MEMBERS_MAX)
    .map((p) => ({ userId: p.author.slice(6), name: p.name }));
  const agents = [...new Set(who.filter((p) => p.kind === "agent").map((p) => p.name))].slice(
    0,
    AGENTS_MAX,
  );
  const top: { path: string; about?: string }[] = ws.foldersBuilt
    ? (await childFolders(ctx, ws._id, "", FOLDERS_OFFERED)).folders
    : (await shelvesOf(ctx, ws._id)).shelves
        .filter((s) => s.shelf !== "")
        .slice(0, FOLDERS_OFFERED)
        .map((s) => ({ path: s.shelf }));
  const folders = new Map<string, FolderOption>();
  for (const f of top) {
    folders.set(f.path, { path: f.path, ...(f.about ? { about: f.about } : {}), titles: [] });
  }
  for (const c of concepts) {
    const dir = dirOf(c.id);
    if (!dir) continue;
    const shelf = dir.split("/")[0] as string;
    folders.get(shelf)?.titles.push(c.title);
    if (!folders.has(dir)) {
      const row = ws.foldersBuilt ? await folderOf(ctx, ws._id, dir) : null;
      folders.set(dir, {
        path: dir,
        ...(row?.about ? { about: row.about } : {}),
        titles: [c.title],
      });
    } else if (dir !== shelf) folders.get(dir)?.titles.push(c.title);
  }
  return { members, agents, folders: [...folders.values()], concepts };
}

// ---- the readers ---------------------------------------------------------------

/**
 * Answer a librarian's question from records, by its plan: one internal
 * call after the Jev request (ask.ts runAsk), whose reads past the first
 * READ_UNIT count as a call's would (metered.ts readsCounted). `hits` are
 * the word hits Ask already found, for "where" and "who" when Libro isn't
 * sure which one is meant.
 */
export const answer = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    plan: v.any(),
    question: v.string(),
    userId: v.optional(v.string()),
    hits: v.array(v.string()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, { workspaceId, plan, question, userId, hits, offset }): Promise<Report> => {
    const ws = await ctx.db.get(workspaceId);
    if (!ws) return { kind: "none", hint: "This library is gone." };
    return await readsCounted(ctx, ws, (c) =>
      reportOf(c, ws, plan as Plan, { userId, hits, offset: offsetOf(offset), question }),
    );
  },
});

type Asked = { userId?: string; hits: string[]; offset: number; question: string };

async function reportOf(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  plan: Plan,
  asked: Asked,
): Promise<Report> {
  switch (plan.reader) {
    case "content":
    case "none":
      return { kind: "none", hint: plan.reader === "none" ? plan.hint : NOT_THE_LIBRARY };
    case "needs":
      return { kind: "list", list: await needsList(ctx, ws, plan, asked) };
    case "history":
      return { kind: "list", list: await historyList(ctx, ws, plan, asked) };
    case "place":
      return await placeReport(ctx, ws, plan.target);
    case "words":
      return await wordsReport(ctx, ws, plan.title, asked.hits, asked.question);
    case "shelf_for": {
      const to: Location = { root: "concepts", folder: plan.path };
      return {
        kind: "place",
        place: { path: plan.path, title: folderName(plan.path), dir: dirOf(plan.path), ...at(to) },
      };
    }
    case "stats":
      return { kind: "stats", stats: await statsOf(ctx, ws, plan, asked) };
    case "who":
      return { kind: "list", list: await whoList(ctx, ws, plan) };
  }
}

/** Whether the asker is an Admin here: who reads members' emails in history (model.ts revisionPeople). */
const isAdmin = async (ctx: MutationCtx, ws: Doc<"workspaces">, userId?: string) =>
  userId ? (await roleIn(ctx, ws, userId)) === "admin" : false;

async function needsList(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  plan: Extract<Plan, { reader: "needs" }>,
  asked: Asked,
): Promise<List> {
  const to = needsLocation(plan.group);
  const under = (id: string) => !plan.shelf || beneath(plan.shelf, dirOf(id));
  const rows: Row[] = [];
  if (plan.group === "unanswered") {
    const work = await agentWork(
      ctx,
      ws,
      await openShelf(ctx, ws._id, { all: true }),
      asked.userId,
    );
    for (const g of work.gaps) {
      const search: Location = { root: "search", q: g.text };
      rows.push({
        title: g.text,
        dir: "",
        updatedAt: g.at,
        by: null,
        client: null,
        why: `asked ${g.count === 1 ? "once" : `${g.count} times`}, nothing answers it`,
        link: locationHref(search),
      });
    }
    for (const f of work.files) {
      rows.push({
        source: f.id,
        title: f.title,
        dir: "",
        updatedAt: f.at,
        by: null,
        client: null,
        why: "no concept cites it yet",
        link: locationHref({ root: "files", file: f.id }),
      });
    }
    return listOf("Waiting for an agent", rows, to);
  }
  const shelf = await openShelf(ctx, ws._id, { all: true });
  const items = shelf.filter(
    (p) => p.kind !== "synonym" && inGroup(p, plan.group) && under(p.subject),
  );
  const titles = await model.titlesOf(ctx, ws._id, items.slice(0, ROWS).flatMap(conceptsNamed));
  for (const p of items) {
    rows.push({
      id: p.subject,
      title: titles[p.subject] ?? p.subject,
      dir: dirOf(p.subject),
      updatedAt: p.created_at,
      by: p.by === "libro" ? "Libro" : null,
      client: p.client ? appLabel(p.client) : null,
      why: p.reason,
      link: conceptLink(p.subject),
    });
  }
  const title = {
    approve: "Changes to approve",
    merges: "Likely duplicates",
    retire: "To retire",
    confirm: "To confirm",
    stale: "Past their review date",
    unanswered: "Waiting for an agent",
    any: "Waiting for a person",
  }[plan.group];
  return listOf(plan.shelf ? `${title} in ${plan.shelf}` : title, rows, to);
}

/** Revisions written in a range, newest first, at most CHANGED_SCAN, through the plan's filters. */
async function changesIn(
  ctx: MutationCtx,
  ws: Id<"workspaces">,
  range: { since?: number; until?: number },
  keep: (r: Doc<"revisions">) => boolean,
) {
  const revs = await ctx.db
    .query("revisions")
    .withIndex("by_workspace", (q) => {
      const w = q.eq("workspaceId", ws);
      const from = range.since === undefined ? w : w.gte("_creationTime", range.since);
      return range.until === undefined ? from : from.lt("_creationTime", range.until);
    })
    .order("desc")
    .take(CHANGED_SCAN);
  return {
    revs: revs.filter((r) => r.cid !== THESAURUS_ID && keep(r)),
    capped: revs.length === CHANGED_SCAN,
  };
}

/** Whether a revision passes a "what changed"'s filters. Pure. */
export function revisionKept(
  r: { userId?: string; client?: string; cid: string; frontmatter?: unknown },
  f: { userId?: string; agent?: string; shelf?: string; type?: string },
): boolean {
  if (f.userId && r.userId !== f.userId) return false;
  if (f.agent && (!r.client || appLabel(r.client) !== f.agent)) return false;
  if (f.shelf && !beneath(f.shelf, dirOf(r.cid))) return false;
  if (f.type) {
    const type = (r.frontmatter as { type?: unknown } | null)?.type;
    if (f.type === "Decision" ? type !== "Decision" : type === "Decision") return false;
  }
  return true;
}

async function historyList(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  plan: Extract<Plan, { reader: "history" }>,
  asked: Asked,
): Promise<List> {
  const { revs, capped } = await changesIn(ctx, ws._id, plan, (r) => revisionKept(r, plan));
  const shown = await model.historyRows(
    ctx,
    revs.slice(0, ROWS),
    await isAdmin(ctx, ws, asked.userId),
  );
  const rows: Row[] = shown.map((h) => ({
    id: h.id ?? h.cid,
    title: h.title,
    dir: dirOf(h.id ?? h.cid),
    updatedAt: h.at,
    by: h.person ?? (h.libro ? "Libro" : null),
    client: h.agent,
    why: h.summary ?? REVISION_WORDS[h.kind] ?? h.kind,
    link: conceptLink(h.id ?? h.cid),
  }));
  const to: Location = plan.day
    ? { root: "history", day: plan.day, ...(asked.offset ? { tz: -asked.offset } : {}) }
    : plan.shelf && !plan.since && !plan.userId && !plan.agent
      ? { root: "concepts", folder: plan.shelf }
      : { root: "history" };
  return listOf(plan.title, rows, to, { total: revs.length, capped });
}

async function placeReport(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  target: NonNullable<Understanding["target"]>,
): Promise<Report> {
  if (target.kind === "concept") {
    const doc = await model.getByCid(ctx, ws._id, target.id);
    if (!doc) return { kind: "none", hint: `${target.title} is no longer in the library.` };
    const to: Location = { root: "concepts", file: doc.cid };
    return {
      kind: "place",
      place: { id: doc.cid, title: doc.title ?? doc.cid, dir: dirOf(doc.cid), ...at(to) },
    };
  }
  const to: Location = { root: "concepts", folder: target.path };
  return {
    kind: "place",
    place: {
      path: target.path,
      title: folderName(target.path),
      dir: dirOf(target.path),
      ...at(to),
    },
  };
}

/** The word hits Ask found, each with who wrote it: when Libro isn't sure which one is meant. */
async function wordsReport(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  title: string,
  hits: string[],
  question: string,
): Promise<Report> {
  const docs: Doc<"concepts">[] = [];
  for (const id of hits.slice(0, ROWS)) {
    const d = await model.getByCid(ctx, ws._id, id);
    if (d && d.cid !== THESAURUS_ID) docs.push(d);
  }
  if (docs.length === 0) {
    return { kind: "none", hint: "Nothing in the library matches those words." };
  }
  const who = await whoOf(
    ctx,
    docs.map((d) => ({ authors: d.authors ?? [] })),
  );
  const rows: Row[] = docs.map((d) => ({
    id: d.cid,
    title: d.title ?? d.cid,
    dir: dirOf(d.cid),
    updatedAt: d.updatedAt ?? d._creationTime,
    by: who(d.authors ?? []),
    client: null,
    link: conceptLink(d.cid),
  }));
  return { kind: "list", list: listOf(title, rows, { root: "search", q: question }) };
}

async function whoList(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  plan: Extract<Plan, { reader: "who" }>,
): Promise<List> {
  const doc = await model.getByCid(ctx, ws._id, plan.id);
  const to: Location = { root: "concepts", file: plan.id };
  if (!doc) return listOf(`Who wrote ${plan.title}`, [], to);
  const revs = await ctx.db
    .query("revisions")
    .withIndex("by_concept", (q) => q.eq("conceptId", doc._id))
    .order("desc")
    .take(50);
  const people = await model.revisionPeople(ctx, revs, false);
  const rows: Row[] = revs.map((r) => {
    const w = people(r);
    return {
      id: doc.cid,
      title: doc.title ?? doc.cid,
      dir: dirOf(doc.cid),
      updatedAt: model.revisionAt(r),
      by: w.person ?? (w.libro ? "Libro" : null),
      client: w.agent,
      why: REVISION_WORDS[r.kind] ?? r.kind,
      link: conceptLink(doc.cid),
    };
  });
  return listOf(`Who wrote ${doc.title ?? doc.cid}`, rows, to, { capped: revs.length === 50 });
}

/** The most frequent name among `names`, with its count: "Maya (12)". Pure. */
export function mostOf(names: (string | null)[]): string | null {
  const counts = new Map<string, number>();
  for (const n of names) if (n) counts.set(n, (counts.get(n) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  return top ? `${top[0]} (${top[1]})` : null;
}

async function statsOf(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  plan: Extract<Plan, { reader: "stats" }>,
  asked: Asked,
): Promise<Stats> {
  const shelf = await openShelf(ctx, ws._id, { all: true });
  const needs = needsByFolder(shelf);
  const { revs, capped } = await changesIn(ctx, ws._id, plan, (r) =>
    revisionKept(r, plan.shelf ? { shelf: plan.shelf } : {}),
  );
  const people = await model.revisionPeople(ctx, revs, false);
  const who = revs.map(people);
  const changes = `${revs.length}${capped ? "+" : ""}`;
  const history = locationHref({ root: "history" });
  const activity: Fact[] = [
    { label: "Changes in the period", value: changes, link: history },
    ...(mostOf(who.map((w) => w.person))
      ? [{ label: "Wrote most", value: mostOf(who.map((w) => w.person)) as string }]
      : []),
    ...(mostOf(who.map((w) => w.agent))
      ? [{ label: "Agent that wrote most", value: mostOf(who.map((w) => w.agent)) as string }]
      : []),
  ];
  if (plan.shelf) {
    const row = await folderOf(ctx, ws._id, plan.shelf);
    const link = locationHref({ root: "concepts", folder: plan.shelf });
    return {
      title: `${plan.shelf} in numbers`,
      facts: [
        { label: "Concepts beneath it", value: row?.total ?? 0, link },
        { label: "Directly in it", value: row?.count ?? 0, link },
        { label: "Waiting for a person", value: needs.folders.get(plan.shelf) ?? 0 },
        ...activity,
      ],
    };
  }
  const status = await model.statusOf(ctx, ws, shelf.length);
  const total = Math.max(0, ws.conceptCount - (status.by_type.Thesaurus ?? 0));
  const top = ws.foldersBuilt
    ? await childFolders(ctx, ws._id, "")
    : {
        folders: (await shelvesOf(ctx, ws._id)).shelves.filter((s) => s.shelf !== ""),
        capped: false,
      };
  const work = await agentWork(ctx, ws, shelf, asked.userId);
  const week = await questionsOf(ctx, ws, Date.now());
  return {
    title: "The library in numbers",
    facts: [
      { label: "Concepts", value: total, link: locationHref({ root: "concepts" }) },
      { label: "Decisions", value: status.by_type.Decision ?? 0 },
      { label: "Notes", value: Math.max(0, total - (status.by_type.Decision ?? 0)) },
      { label: "Top folders", value: `${top.folders.length}${top.capped ? "+" : ""}` },
      { label: "Files", value: ws.sourceCount ?? 0, link: locationHref({ root: "files" }) },
      { label: "Waiting for a person", value: needs.total, link: locationHref({ root: "needs" }) },
      {
        label: "Waiting for an agent",
        value: work.count,
        link: locationHref({ root: "needs", group: "agent" }),
      },
      { label: "Questions this week", value: `${week.answered} of ${week.asked} found something` },
      ...activity,
    ],
  };
}

/**
 * A reply's dashboard addresses made absolute on `site`, for an agent to
 * give its person (the MCP's `ask`); the dashboard keeps them relative. Pure.
 */
export function absoluteLinks<
  R extends { list?: List; place?: Place; stats?: Stats; link?: string },
>(r: R, site: string): R {
  const abs = (href: string) =>
    href.startsWith("/") ? `${site.replace(/\/+$/, "")}${href}` : href;
  return {
    ...r,
    ...(r.link ? { link: abs(r.link) } : {}),
    ...(r.list
      ? {
          list: {
            ...r.list,
            link: abs(r.list.link),
            rows: r.list.rows.map((x) => ({ ...x, link: abs(x.link) })),
          },
        }
      : {}),
    ...(r.place ? { place: { ...r.place, link: abs(r.place.link) } } : {}),
    ...(r.stats
      ? {
          stats: {
            ...r.stats,
            facts: r.stats.facts.map((f) => (f.link ? { ...f, link: abs(f.link) } : f)),
          },
        }
      : {}),
  };
}
