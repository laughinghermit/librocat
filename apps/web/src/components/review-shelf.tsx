import { Fragment, type ReactNode } from "react";
import {
  approveAll,
  approveChange,
  decideProposal,
  dismissGap,
  rejectChange,
} from "@/app/dashboard/libro/actions";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { RowText } from "@/components/library-list";
import { ReviewRow } from "@/components/review-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Item, ItemActions, ItemContent, ItemGroup } from "@/components/ui/item";
import { NavLink } from "@/components/ui/nav-link";
import { agentMark } from "@/lib/agent-policy";
import { ago } from "@/lib/groups";
import { type Gap, type Proposal, sourceHref, type Waiting } from "@/lib/librocat";
import { type Ask, type Group, SURE_NOUNS, sureGroups, workedBy } from "@/lib/review-groups";
import { shelfName, shelfParam } from "@/lib/shelves";
import { entryLink, formatDate } from "@/lib/utils";

/** Each kind of proposal in a person's words, in the order the shelf shows them. */
export const KIND: Record<Proposal["kind"], string> = {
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
  shelve: "Move to a shelf",
};

/**
 * What each kind is about (lib/review-groups.ts), the Filter's Kind:
 * Missing, Outdated, Duplicates, or how concepts are filed. Each row's own
 * line says exactly which, and its button what to do.
 */
export const GROUP: Record<Proposal["kind"], Group> = {
  date: "Outdated",
  stale: "Outdated",
  supersede: "Outdated",
  deprecate: "Outdated",
  merge: "Duplicates",
  synonym: "Duplicates",
  gap: "Missing",
  add: "Changes",
  edit: "Changes",
  delete: "Changes",
  related: "Filing",
  shelve: "Filing",
};

/** A change request (convex/changes.ts): an agent's write, waiting for an Admin. */
const isChange = (p: Proposal) => p.kind === "add" || p.kind === "edit" || p.kind === "delete";

/** A change request's page. */
export const changeHref = (id: string) => `/dashboard/libro/${id}`;

/**
 * A row of Needs you: what it's about (`group`, the Filter's Kind), who
 * works it (`route`: the person, or an agent first), what the person is
 * asked to do (`ask`, the tab's groups), its concept's shelf as the address
 * has it (none: a tag pair, a question, a file), what a search matches,
 * `at`, when it came up (asked, added, or proposed), and the row.
 */
export type Entry = {
  key: string;
  group: Group;
  route: "agent" | "person";
  ask: Ask;
  shelf: string | null;
  text: string;
  at: number;
  node: ReactNode;
};

/** How a row sits: `flush` in a section, `line` under its own hairline (item.tsx). */
type Rows = "flush" | "line";

/** The two rows for an agent: what it couldn't find, and a file no concept cites. */
const COULDNT_FIND = "Couldn't find";
const FILE_WAITING = "File waiting";

/**
 * Everything waiting for the person, one outline row each: what it is
 * about, its kind, one line of why, and its buttons (under the text on a
 * phone). `back`: the page a decision is made on.
 */
export function reviewEntries({
  items,
  titles,
  back,
  gaps = [],
  waiting = [],
  self,
  readOnly = false,
  decides = true,
  oldest = false,
  rows = "flush",
}: {
  items: Proposal[];
  /** On a concept's own view: that concept, named without a link to itself. */
  self?: string;
  /** The concepts' titles by id (convex/dashboard.ts). */
  titles: Record<string, string>;
  back: string;
  /** Home: this week's questions with no answer yet. */
  gaps?: Gap[];
  /** Home: sources no concept cites yet. */
  waiting?: Waiting[];
  /** A Reader's: the same rows, without their buttons (they change nothing). */
  readOnly?: boolean;
  /** False for an Editor while the library approves changes: only its Admins decide. */
  decides?: boolean;
  /** Oldest first; else newest first (the list's sort). */
  oldest?: boolean;
  /** `line`: rows each under their own hairline (Needs you, as the Library's other tabs); `flush`: in a section. */
  rows?: Rows;
}): Entry[] {
  // A question, a file: an agent's to fill first (convex/routing.ts).
  const forAgent = { group: "Missing", route: "agent", ask: "confirm", shelf: null } as const;
  const ask = gaps.map((g) => ({
    key: `gap:${g.key}`,
    ...forAgent,
    at: g.at,
    text: `${g.text} ${COULDNT_FIND}`,
    node: (
      <ForAgent
        title={g.text}
        when={g.at}
        about={g.count > 1 ? `Asked ${g.count} times, no answer yet.` : "Asked, no answer yet."}
        dismiss={dismissGap.bind(null, "question", g.key)}
        readOnly={readOnly}
        rows={rows}
      />
    ),
  }));
  const files = waiting.map((w) => ({
    key: `file:${w.id}`,
    ...forAgent,
    at: w.at,
    text: `${w.title} ${FILE_WAITING}`,
    node: (
      <ForAgent
        title={
          <NavLink href={`${sourceHref(w.id)}?back=needs`} className={entryLink} prefetch={false}>
            {w.title}
          </NavLink>
        }
        when={w.at}
        about="No concepts cite it yet."
        dismiss={dismissGap.bind(null, "source", w.id)}
        readOnly={readOnly}
        rows={rows}
      />
    ),
  }));
  const proposals = items.map((p) => ({
    key: `proposal:${p.id}`,
    group: GROUP[p.kind],
    route: p.route,
    ask: p.group,
    shelf: p.shelf === null ? null : shelfParam(p.shelf),
    at: p.created_at,
    text: [
      titles[p.subject] ?? p.subject,
      p.target ? (titles[p.target] ?? p.target) : "",
      KIND[p.kind],
    ].join(" "),
    node: proposalRow(p, titles, back, self, readOnly, !readOnly && !decides, rows),
  }));
  return [...ask, ...files, ...proposals].sort((a, b) => (oldest ? a.at - b.at : b.at - a.at));
}

/**
 * One proposal's row. In Needs you it opens under itself: a merge's draft,
 * or the concept it's about (a tag pair has nothing more to show). On a
 * concept's own view it stays one line, the concept being open already.
 */
function proposalRow(
  p: Proposal,
  titles: Record<string, string>,
  back: string,
  self: string | undefined,
  readOnly: boolean,
  /** An Editor while the library approves changes: no buttons, and who decides instead. */
  waiting = false,
  rows: Rows = "flush",
) {
  // A change request opens its page, where its proposer may withdraw it.
  if (isChange(p)) return changeRow(p, rows, !readOnly && !waiting, self === undefined);
  const head = (
    <RowText
      title={<Subjects proposal={p} titles={titles} self={self} />}
      badges={rowBadge(p, self === undefined)}
      {...rowMeta(p, self === undefined)}
      when={p.created_at}
      line={
        <>
          {p.reason}
          {p.kind === "merge" && (
            <>
              {" "}
              <DraftCheck support={p.support} />
            </>
          )}
        </>
      }
    />
  );
  const actions = waiting ? (
    <span className="text-sm text-muted-foreground">Waiting for an admin.</span>
  ) : readOnly ? null : (
    <Decide proposal={p} back={back} inRow={self === undefined} />
  );
  if (self !== undefined || p.kind === "synonym") {
    return (
      <Item variant={rows} size="sm">
        <ItemContent className="min-w-0">{head}</ItemContent>
        {actions && <ItemActions wrap>{actions}</ItemActions>}
      </Item>
    );
  }
  return p.kind === "merge" ? (
    <ReviewRow head={head} actions={actions} shown={<Draft proposal={p} />} />
  ) : (
    <ReviewRow head={head} actions={actions} concept={p.subject} />
  );
}

/**
 * A change request's row: what it does and who asked. Its title is the one
 * way to its page, where its lines are read (and a rejection can say why);
 * the decision itself is on the row, as every Needs you row's is, for who
 * may make it (an Admin, while the library approves changes). A decision
 * that can't go through (the concept changed since) lands on the page,
 * which says why.
 */
function changeRow(p: Proposal, rows: Rows, decides: boolean, listed: boolean) {
  return (
    <Item variant={rows} size="sm">
      <ItemContent className="min-w-0">
        <RowText
          title={
            <NavLink href={changeHref(p.id)} className={entryLink} prefetch={false}>
              {KIND[p.kind]}: {p.subject}
            </NavLink>
          }
          badges={rowBadge(p, listed)}
          {...rowMeta(p, listed)}
          when={p.created_at}
          line={`${p.reason}${p.client ? ` From ${p.client}.` : ""}`}
        />
      </ItemContent>
      {decides && (
        <ItemActions wrap>
          <form action={approveChange.bind(null, p.id)}>
            <Button type="submit" size="sm" variant="outline" {...agentMark("change.approve")}>
              Approve
            </Button>
          </form>
          <form action={rejectChange.bind(null, p.id)}>
            <Button type="submit" size="sm" variant="ghost" {...agentMark("change.reject")}>
              Reject
            </Button>
          </form>
        </ItemActions>
      )}
    </Item>
  );
}

/**
 * A row's one badge. In Needs you, where its heading says what's asked:
 * only that Libro is sure (the rows "Approve all" takes). On a concept's
 * own page, with no heading over it: what it's about.
 */
function rowBadge(p: Proposal, listed: boolean) {
  if (!listed) return <Badge variant="outline">{GROUP[p.kind]}</Badge>;
  return p.sure && SURE_NOUNS[p.kind] ? <Badge variant="outline">Libro is sure</Badge> : null;
}

/**
 * In Needs you, a row's quiet facts: the agent on it or that prepared it
 * ("Claude Code is on it", "Claude Code prepared this · 2h ago"), and its
 * concept's shelf ("General" for none; a tag pair has no shelf).
 */
function rowMeta(p: Proposal, listed: boolean): { who?: string; aside?: string } {
  if (!listed) return {};
  const worked = workedBy(p);
  return {
    ...(worked
      ? { who: worked.at === undefined ? worked.text : `${worked.text} · ${ago(worked.at)}` }
      : {}),
    ...(p.shelf === null ? {} : { aside: shelfName(p.shelf) }),
  };
}

/**
 * "Approve all", by what the person is asked to do (the group whose heading
 * holds the button): for each kind, the items Libro is sure of, two or more
 * (lib/review-groups.ts sureGroups), approved in one press; and, for an
 * Admin, the new concepts agents asked to add.
 */
export function approveAllOf(items: Proposal[], admin = false): Partial<Record<Ask, ReactNode[]>> {
  const out: Partial<Record<Ask, ReactNode[]>> = {};
  const button = (ask: Ask, ids: string[], label: string, sure: boolean) => {
    out[ask] = [
      ...(out[ask] ?? []),
      <form key={label} action={approveAll.bind(null, ids, sure)}>
        <Button type="submit" size="sm" variant="outline" {...agentMark("needs.bulk")}>
          {label}
        </Button>
      </form>,
    ];
  };
  // New concepts agents asked to add: only an Admin approves them.
  const adds = admin ? items.filter((p) => p.kind === "add").map((p) => p.id) : [];
  if (adds.length > 1) button("approve_change", adds, `Approve ${adds.length} new concepts`, false);
  for (const g of sureGroups(items)) {
    const ask = items.find((p) => p.id === g.ids[0])?.group ?? "confirm";
    button(ask, g.ids, `Approve ${g.ids.length} sure ${g.noun}`, true);
  }
  return out;
}

/** A concept's own proposals, on its page: the same rows, in one list. */
export function ReviewShelf(props: {
  items: Proposal[];
  titles: Record<string, string>;
  back: string;
  self?: string;
  readOnly?: boolean;
  decides?: boolean;
}) {
  return (
    <ItemGroup>
      {reviewEntries(props).map((e) => (
        <Fragment key={e.key}>{e.node}</Fragment>
      ))}
    </ItemGroup>
  );
}

// A row's decisions: the one it suggests outlined, the way out (Dismiss)
// quiet. A list of them has many rows, and a screen only one filled button.

/** A row for an agent, not for a decision: what waits, and a Dismiss for what isn't worth filling. */
function ForAgent({
  title,
  when,
  about,
  dismiss,
  readOnly = false,
  rows = "flush",
}: {
  title: ReactNode;
  /** When it came up (ms): its stamp on the right. */
  when: number;
  about: string;
  dismiss: () => Promise<void>;
  readOnly?: boolean;
  rows?: Rows;
}) {
  return (
    <Item variant={rows} size="sm">
      <ItemContent className="min-w-0">
        <RowText title={title} when={when} line={about} />
      </ItemContent>
      {!readOnly && (
        <ItemActions wrap>
          <form action={dismiss}>
            <Button type="submit" size="sm" variant="ghost" {...agentMark("needs.dismiss")}>
              Dismiss
            </Button>
          </form>
        </ItemActions>
      )}
    </Item>
  );
}

/** The concepts an item is about, by title (a tag pair, by its two tags). */
function Subjects({
  proposal: p,
  titles,
  self,
}: {
  proposal: Proposal;
  titles: Record<string, string>;
  /** The concept the shelf is shown for (none in Needs you, where every name is plain). */
  self?: string;
}) {
  // In Needs you the row itself opens the concept: names, not links. On a
  // concept's own view, the other concept of a pair is a link to it.
  const named = (id: string) =>
    self === undefined || id === self ? (
      <span>{titles[id] ?? id}</span>
    ) : (
      <ConceptLink id={id}>{titles[id] ?? id}</ConceptLink>
    );
  if (p.kind === "synonym") {
    return (
      <span className="font-mono">
        {p.subject} → {p.target}
      </span>
    );
  }
  // In Needs you a row is one title: the concept to decide on. Its other
  // concept (what it merges into, what replaces it) is in its line and where
  // it opens. On a concept's own view both are named, the other as a link.
  const both =
    self !== undefined &&
    p.target &&
    p.kind !== "stale" &&
    p.kind !== "date" &&
    p.kind !== "gap" &&
    // A shelf move's target is a shelf, named in its line.
    p.kind !== "shelve";
  return (
    <span>
      {named(p.subject)}
      {both && p.target && (
        <>
          {" → "}
          {named(p.target)}
        </>
      )}
    </span>
  );
}

/**
 * A proposal's buttons, at most two. In a Needs you row an Outdated item
 * sets the suggested review date in one press; another date is picked on
 * the concept's own page, where its shelf has the date field.
 */
function Decide({
  proposal: p,
  back,
  inRow = false,
}: {
  proposal: Proposal;
  back: string;
  inRow?: boolean;
}) {
  if (p.kind === "stale") {
    return (
      <>
        <form action={decideProposal.bind(null, p.id, "verify", back)}>
          <Button type="submit" size="sm" variant="outline" {...agentMark("needs.decide")}>
            Still true
          </Button>
        </form>
        <form action={decideProposal.bind(null, p.id, "approve", back)}>
          <Button type="submit" size="sm" variant="ghost" {...agentMark("needs.decide")}>
            Retire
          </Button>
        </form>
      </>
    );
  }
  return (
    <>
      {p.kind === "date" && p.target && inRow ? (
        <form action={decideProposal.bind(null, p.id, "approve", back)}>
          <input type="hidden" name="date" value={p.target} />
          <Button type="submit" size="sm" variant="outline" {...agentMark("needs.decide")}>
            Set {formatDate(p.target)}
          </Button>
        </form>
      ) : p.kind === "date" && p.target ? (
        // The suggested date, which the person may change before setting it
        // (convex/libro.ts decideProposal checks it is after today).
        <form
          action={decideProposal.bind(null, p.id, "approve", back)}
          className="flex items-center gap-2"
        >
          <Input
            name="date"
            type="date"
            aria-label="Review date"
            required
            min={tomorrow()}
            defaultValue={p.target}
            className="h-7 w-36"
            {...agentMark("form.field")}
          />
          <Button type="submit" size="sm" variant="outline" {...agentMark("needs.decide")}>
            Set
          </Button>
        </form>
      ) : (
        <form action={decideProposal.bind(null, p.id, "approve", back)}>
          <Button type="submit" size="sm" variant="outline" {...agentMark("needs.decide")}>
            {APPROVE[p.kind] ?? "Approve"}
          </Button>
        </form>
      )}
      <form action={decideProposal.bind(null, p.id, "dismiss", back)}>
        <Button type="submit" size="sm" variant="ghost" {...agentMark("needs.dismiss")}>
          Dismiss
        </Button>
      </form>
    </>
  );
}

/** Approve, named for what it does, so a glance says what a click changes. */
const APPROVE: Record<string, string> = {
  merge: "Merge",
  supersede: "Replace",
  deprecate: "Retire",
  gap: "Mark stale",
  related: "Link",
  shelve: "Move",
};

/** Tomorrow as YYYY-MM-DD (UTC): the earliest review date a person can pick. */
function tomorrow(): string {
  return new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
}

/**
 * Approving a merge rewrites its target with this draft (convex/libro.ts
 * decideProposal): it's what the row opens to, to read before Merge.
 */
function Draft({ proposal: p }: { proposal: Proposal }) {
  if (!p.draft) return <p className="text-sm text-muted-foreground">No draft to show.</p>;
  return (
    <div className="flex flex-col gap-2">
      {p.draft.title && <p className="text-sm font-medium">{p.draft.title}</p>}
      {p.draft.description && (
        <p className="text-sm text-muted-foreground">{p.draft.description}</p>
      )}
      {p.draft.body && <ConceptBody id={p.target ?? p.subject} body={p.draft.body} />}
    </div>
  );
}

// A merge draft is agent-written, so Jev checks it against its two sources
// (convex/libro.ts checkDraft). Below 80 % it says something neither says.
function DraftCheck({ support }: { support: number | null }) {
  if (support === null) return <span>Not checked against its sources yet.</span>;
  const pct = Math.round(support * 100);
  return support >= 0.8 ? (
    <span>The draft matches its sources ({pct}%).</span>
  ) : (
    <span className="text-destructive">
      The draft says things its sources don't ({pct}%). Read both first.
    </span>
  );
}
