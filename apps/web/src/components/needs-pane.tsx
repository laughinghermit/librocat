import { AlertTriangle } from "lucide-react";
import { redirect } from "next/navigation";
import { decideChange, decideProposal, dismissGap } from "@/app/dashboard/libro/actions";
import { dismissNote } from "@/app/dashboard/note-actions";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { CopyButton } from "@/components/copy-button";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, FileHead, Pane, PaneLine } from "@/components/explorer-pane";
import { Stamp } from "@/components/local-date";
import { type NeedAction, NeedActions } from "@/components/need-actions";
import { RequestView } from "@/components/request-view";
import { Fact, Facts } from "@/components/section";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { GridLink } from "@/components/ui/grid";
import { Input } from "@/components/ui/input";
import { agentMark } from "@/lib/agent-policy";
import {
  AGENT_GROUP,
  fileHref,
  folderHref,
  NEED_GROUPS,
  NEEDS,
  needKindValue,
  needSlug,
  needsHref,
  searchHref,
} from "@/lib/explorer";
import { ago } from "@/lib/groups";
import { conceptHref, getNeeds, getTree, type Need } from "@/lib/librocat";
import { needHasPage } from "@/lib/location-url";
import {
  ADMIN_DECIDES,
  AGENT_WORDS,
  decisionOf,
  isChange,
  itemHref,
  itemId,
  nameOf,
  noteHref,
  whatOf,
} from "@/lib/need-words";
import { SURE_NOUNS, workedBy } from "@/lib/review-groups";
import { formatDate } from "@/lib/utils";

/** Approve, named for what it does, so a glance says what a press changes. */
const APPROVE: Partial<Record<Need["kind"], string>> = {
  merge: "Merge",
  supersede: "Replace",
  deprecate: "Retire",
  gap: "Mark stale",
  related: "Link",
  shelve: "Move",
};

/** What to tell an agent about what waits for one, while none is connected. */
const WAITING_PROMPT = "Check librocat's review shelf and do what's waiting for an agent.";

/** What a decision failed on, from `?libro=` (dashboard/libro/actions.ts). */
const FAILED: Record<string, string> = {
  decision: "That decision couldn't be saved. Please try again.",
  date: "Pick a review date after today.",
};

/**
 * An item's decisions: the one it suggests, and the rest. `back`: the page
 * a failure is said on; `next`: where to go once decided (an item's own
 * page; a list stays). None for who doesn't decide.
 */
function actionsOf(p: Need, back: string, next: string | null): [NeedAction, ...NeedAction[]] {
  const decide = (d: "approve" | "dismiss" | "verify") =>
    decideProposal.bind(null, p.id, d, back, next);
  const dismiss: NeedAction = {
    label: "Dismiss",
    run: decide("dismiss"),
    control: "needs.dismiss",
  };
  if (isChange(p)) {
    const id = "request" in p && p.request ? p.request : p.id;
    // Your own request: yours to withdraw, another's to approve.
    if ("yours" in p && p.yours) {
      return [
        {
          label: "Withdraw",
          run: decideChange.bind(null, id, "withdraw", false),
          control: "change.withdraw",
        },
      ];
    }
    return [
      {
        label: "Approve",
        run: decideChange.bind(null, id, "approve", false),
        control: "change.approve",
      },
      {
        label: "Reject",
        run: decideChange.bind(null, id, "reject", false),
        control: "change.reject",
      },
    ];
  }
  if (p.kind === "stale") {
    return [
      { label: "Still true", run: decide("verify"), control: "needs.decide" },
      { label: "Retire", run: decide("approve"), control: "needs.decide" },
    ];
  }
  if (p.kind === "date" && p.target) {
    return [
      {
        // The date is in the row's sentence; the button's name and tooltip say it too.
        label: "Set date",
        says: `Set review date: ${formatDate(p.target)}`,
        run: decide("approve"),
        control: "needs.decide",
        fields: { date: p.target },
      },
      dismiss,
    ];
  }
  return [
    { label: APPROVE[p.kind] ?? "Approve", run: decide("approve"), control: "needs.decide" },
    dismiss,
  ];
}

/**
 * Needs you, one flat list as an IDE's source control shows its changes
 * (docs/design.md, "Needs you"): what the person decides, its kinds A to
 * Z (change requests, what to confirm, merges, what to retire). Each row says each
 * thing once: its concept (Name), the ask (What), its folder, since when,
 * and its decision. `slug` (`?kind=`) narrows it to one kind, the tree's
 * row for it: a person's kind lists all of it, with who decides where one
 * can't; `agent` lists what waits for an agent, to dismiss only. A request
 * or a merge opens alone (`item`), to read before deciding. One counted
 * call (convex/explorer.ts needs); a change request's page is a query of
 * its own.
 */
export async function NeedsPane({
  slug,
  item,
  focus,
  libro,
  landing = false,
}: {
  slug?: string;
  item?: string;
  /** A row to bring out (`?item=`): an item decided on its row, named by an address. */
  focus?: string;
  libro?: string;
  /** Shown at `/dashboard`: the tree is told where this is. */
  landing?: boolean;
}) {
  // An item's page ends its breadcrumb at its kind, a link back to it (the page's title says
  // which item); a list's ends at itself.
  const top: Crumb = { label: "Needs you", href: slug || item ? NEEDS : undefined };
  const named = slug === AGENT_GROUP.slug ? AGENT_GROUP : NEED_GROUPS.find((g) => g.slug === slug);
  const kindCrumb = (s: string | undefined): Crumb[] => {
    const g = s === AGENT_GROUP.slug ? AGENT_GROUP : NEED_GROUPS.find((x) => x.slug === s);
    return g ? [{ label: g.label, href: needsHref(g.slug) }] : [];
  };
  if (item && slug === "approve") {
    return <RequestView id={item} libro={libro} crumbs={[top, ...kindCrumb("approve")]} />;
  }
  // One read for the whole list, whatever kind the address narrows it to.
  const [{ data, error }, { data: tree }] = await Promise.all([getNeeds(), getTree()]);
  // An item's own page is under Needs you; a narrowed list says its kind.
  const crumbs: Crumb[] = item || !named ? [top] : [top, { label: named.label }];
  if (!data) {
    return (
      <Pane crumbs={crumbs}>
        <div className="pt-4">
          <ErrorAlert>{error ?? "Needs you couldn't be read."}</ErrorAlert>
        </div>
      </Pane>
    );
  }
  const reader = tree?.role === "reader";
  // What needs the person is what they decide (lib/explorer.ts decidesHere).
  const decides = data.decides && !reader;
  const failed = libro && FAILED[libro] && (
    <Alert variant="destructive" className="mt-2">
      <AlertTriangle />
      <AlertDescription>{FAILED[libro]}</AlertDescription>
    </Alert>
  );

  if (item) {
    const p = data.items.find((x) => x.id === item);
    // Nothing to read before deciding: it has no page, and its old address is its row's.
    if (p && !needHasPage(p.kind)) redirect(itemHref(p));
    const back = NEEDS;
    return (
      <Pane
        file={!!p}
        wide={!!p}
        crumbs={[
          ...crumbs,
          ...(p ? kindCrumb(needSlug(p.group)) : []),
          { label: p ? nameOf(p, data.titles) : "Decided" },
        ]}
      >
        {failed}
        {p ? (
          <NeedItem p={p} titles={data.titles} decides={decides} reader={reader} back={back} />
        ) : (
          <PaneLine>This one is decided: nothing more to do here.</PaneLine>
        )}
      </Pane>
    );
  }

  const here = needsHref(named?.slug);
  const agentList = named === AGENT_GROUP;
  const viewer = { decides, reader, agentList };
  // The ask in a few words, and why in its tooltip: Libro's reason, or the note it answers.
  // A chip ("Out of date", "Libro is sure") leads it; chip and words are whole (a phone drops the chip).
  const what = (text: string, why?: string | null, chip?: string | null) => (
    // The chip and the kind's words are whole or absent: a phone leaves the chip out. Only a
    // detail past the words ("Move to deploys/…") is ever cut.
    <span key="what" title={why || undefined} className="flex min-w-0 items-center gap-2">
      {chip && (
        <span className="flex shrink-0 max-md:hidden">
          <Badge variant="outline">{chip}</Badge>
        </span>
      )}
      <span className="truncate">{text}</span>
    </span>
  );
  const since = (at: number) => <Stamp key="at" at={at} />;
  const dismissing = (run: NeedAction["run"]) => (
    <NeedActions more={[{ label: "Dismiss", run, control: "needs.dismiss" }]} />
  );
  const itemRow = (p: Need): ListRow => {
    const [primary, ...more] = actionsOf(p, here, null);
    // With something to read (a diff, a draft) it opens alone; else the row is all of it.
    const paged = needHasPage(p.kind);
    // Its decision (lib/need-words.ts decisionOf): the person's own, a Dismiss in the agent's
    // list, or who decides it, said only to a member who can't.
    const shown = decisionOf(p, viewer);
    const decide =
      shown === "decide" ? (
        <NeedActions primary={primary} more={more} />
      ) : shown === "dismiss" ? (
        dismissing(decideProposal.bind(null, p.id, "dismiss", here, null))
      ) : undefined;
    const who =
      shown === "who" ? (
        <span key="who" title={ADMIN_DECIDES}>
          {ADMIN_DECIDES}
        </span>
      ) : (
        ""
      );
    // One quiet chip at most: what matters before deciding.
    const chip =
      "out_of_date" in p && p.out_of_date
        ? "Out of date"
        : "yours" in p && p.yours
          ? "Yours"
          : p.sure && SURE_NOUNS[p.kind]
            ? "Libro is sure"
            : null;
    return {
      key: p.id,
      // With a page, the row opens it. A row-only item opens the concept it's about, to check
      // before deciding (its own address is its group's with the row brought out, `?item=`);
      // a tag pair is about no one concept.
      href: paged || p.kind === "synonym" ? itemHref(p) : conceptHref(p.subject),
      id: p.id,
      icon: isChange(p) ? "change" : "concept",
      name: nameOf(p, data.titles),
      cells: [
        what(
          whatOf(p),
          "note" in p && p.note ? `${p.note.by} asked: ${p.note.text}` : p.reason,
          chip,
        ),
        // Where: the folder. The row's name already says which concept.
        p.kind !== "synonym" && p.dir ? (
          <GridLink key="dir" href={folderHref(p.dir)}>
            {p.dir}
          </GridLink>
        ) : (
          ""
        ),
        since(p.created_at),
        who,
      ],
      actions: decide,
    };
  };

  // The list's order: its kinds A to Z, as the tree lists them (lib/explorer.ts NEED_GROUPS).
  const person = NEED_GROUPS.flatMap((g) =>
    data.items.filter((p) => p.route === "person" && p.group === g.group),
  );
  const waiting = data.waiting_for_agent;
  // What an agent writes or checks first, the next time it works: its own kind, to dismiss.
  const forAgent: ListRow[] = [
    ...waiting.questions.map(
      (g): ListRow => ({
        key: `gap:${g.key}`,
        href: searchHref(g.text),
        id: g.text,
        icon: "question",
        name: g.text,
        cells: [
          what(AGENT_WORDS.question, g.count > 1 ? `Asked ${g.count} times` : null),
          "",
          since(g.at),
          "",
        ],
        actions: reader ? undefined : dismissing(dismissGap.bind(null, "question", g.key)),
      }),
    ),
    // A person's note for agents ("Request a change"): their words, and what it's on.
    ...(waiting.asks ?? []).map(
      (n): ListRow => ({
        key: `note:${n.id}`,
        href: "",
        id: n.id,
        icon: "change",
        name: n.text,
        cells: [
          what(AGENT_WORDS.note, `${n.by} asked for a change to ${n.target.title}`),
          <GridLink key="on" href={noteHref(n.target)}>
            {n.target.title}
          </GridLink>,
          since(n.at),
          "",
        ],
        actions: reader ? undefined : dismissing(dismissNote.bind(null, n.id)),
      }),
    ),
    ...waiting.files.map(
      (w): ListRow => ({
        key: `file:${w.id}`,
        href: fileHref(w.id),
        id: w.id,
        icon: "file",
        name: w.title,
        cells: [what(AGENT_WORDS.file), "", since(w.at), ""],
        actions: reader ? undefined : dismissing(dismissGap.bind(null, "source", w.id)),
      }),
    ),
    ...data.items.filter((p) => p.route === "agent").map(itemRow),
  ];
  // One kind alone (`?kind=`): all of it. Else what the person decides, every kind.
  const of = NEED_GROUPS.find((g) => g.slug === slug);
  const rows: ListRow[] = agentList
    ? forAgent
    : of
      ? person.filter((p) => p.group === of.group).map(itemRow)
      : person.filter((p) => decisionOf(p, viewer) === "decide").map(itemRow);

  // Something waits for an agent and none is connected: what to tell one, under its list.
  const prompt = agentList && forAgent.length > 0 && !tree?.agentConnected && !reader && (
    <p className="flex flex-wrap items-center gap-2 py-3 pl-6 text-sm text-muted-foreground">
      No agent is connected yet. Tell yours: “{WAITING_PROMPT}”
      <CopyButton value={WAITING_PROMPT} text="Copy prompt" />
    </p>
  );
  // The tree marks the kind shown: the narrowed one, or the kind of the row brought out.
  const brought = focus ? data.items.find((p) => itemId(p) === focus || p.id === focus) : undefined;
  const kind = named?.slug ?? (brought ? needSlug(brought.group) : undefined);
  return (
    <Pane
      crumbs={crumbs}
      here={
        kind
          ? { value: needKindValue(kind), parent: "needs" }
          : landing || focus
            ? { value: "needs" }
            : undefined
      }
    >
      {failed}
      {rows.length === 0 ? (
        <PaneLine>
          {named
            ? "Nothing of this kind waits."
            : forAgent.length > 0
              ? "Nothing needs you. What's left is your agent's: it's under Waiting for your agent."
              : "Nothing needs you. Agents and Libro prepare; you decide what they bring here."}
        </PaneLine>
      ) : (
        <ExplorerList
          head={[
            { label: "Name" },
            // The ask stays as long as the name and the decision do, a phone too.
            { label: "What", kind: "what", phone: true },
            { label: "Where", kind: "path" },
            { label: "Since", kind: "date" },
            { label: "Decide", kind: "decide" },
          ]}
          rows={rows}
          base={here}
          focus={focus}
          under={prompt || undefined}
        />
      )}
    </Pane>
  );
}

/** Words as a sentence: "Possible duplicate." ("Still true?" is one already). */
const sentence = (w: string) => (/[.?]$/.test(w) ? w : `${w}.`);

/** Tomorrow as YYYY-MM-DD (UTC): the earliest review date a person can pick. */
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

/**
 * One item alone: what it is, why it's here, what approving would write (a
 * merge's draft, checked against its two sources), the concepts it names,
 * and its decisions.
 */
function NeedItem({
  p,
  titles,
  decides,
  reader,
  back,
}: {
  p: Need;
  titles: Record<string, string>;
  decides: boolean;
  reader: boolean;
  back: string;
}) {
  const here = needsHref(needSlug(p.group), p.id);
  const [primary, ...more] = actionsOf(p, here, back);
  const worked = workedBy(p);
  const named =
    p.kind === "synonym"
      ? []
      : [
          p.subject,
          ...(p.target && !["date", "stale", "gap", "shelve"].includes(p.kind) ? [p.target] : []),
        ];
  const decision =
    decides && p.route === "person" ? (
      <div className="flex flex-wrap items-center gap-2">
        {p.kind === "date" && p.target ? (
          <form action={primary.run} className="flex items-center gap-2">
            <Input
              name="date"
              type="date"
              aria-label="Review date"
              required
              min={tomorrow()}
              defaultValue={p.target}
              className="w-40"
              {...agentMark("form.field")}
            />
            <SubmitButton {...agentMark(primary.control)}>Set review date</SubmitButton>
          </form>
        ) : (
          <form action={primary.run}>
            <SubmitButton {...agentMark(primary.control)}>{primary.label}</SubmitButton>
          </form>
        )}
        {more.map((a) => (
          <form key={a.label} action={a.run}>
            <SubmitButton variant="outline" {...agentMark(a.control)}>
              {a.label}
            </SubmitButton>
          </form>
        ))}
      </div>
    ) : (
      <p className="text-sm text-muted-foreground">
        {p.route === "agent"
          ? "An agent works this first; it comes to you once it's ready."
          : reader
            ? "Admins and Editors decide what waits here."
            : "An Admin approves this."}
      </p>
    );
  const links = named.map((id, i) => (
    <span key={id}>
      {i > 0 && " → "}
      <ConceptLink id={id}>{titles[id] ?? id}</ConceptLink>
    </span>
  ));
  return (
    <>
      {/* As a change request's page: its name at the left, its decision at the right end of
          the same line from `lg` up, kept at the top; below `lg` the decision is its own row. */}
      <div className="max-lg:contents lg:sticky lg:top-0 lg:z-10 lg:flex lg:items-start lg:justify-between lg:gap-6 lg:border-b lg:bg-background">
        <FileHead
          title={nameOf(p, titles)}
          badges={
            p.sure && SURE_NOUNS[p.kind] ? (
              <Badge variant="outline">Libro is sure</Badge>
            ) : undefined
          }
          meta={
            <>
              {sentence(whatOf(p))} {p.reason}
              {worked && ` ${worked.text}${worked.at === undefined ? "" : ` ${ago(worked.at)}`}.`}
            </>
          }
        />
        <div className="max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:border-b max-lg:bg-background max-lg:py-3 max-md:top-12 lg:shrink-0 lg:pt-6">
          {decision}
        </div>
      </div>
      <div className="flex flex-col gap-6 pt-5 pb-6">
        {p.kind === "merge" ? (
          // The same block as a change's: the merged text as it will read, and beside it
          // what it's drawn from and how Libro's check of it went.
          <section
            aria-label="The merged text"
            className="overflow-hidden rounded-xl text-sm ring-1 ring-foreground/10"
          >
            <div className="grid grid-cols-2 border-b bg-muted/40 text-xs font-medium text-muted-foreground max-xl:hidden">
              <span className="px-4 py-2">The merged text</span>
              <span className="border-l px-4 py-2">Drawn from</span>
            </div>
            <div className="grid xl:grid-cols-2">
              <div className="min-w-0 p-4">
                {p.draft?.body ? (
                  <div className="max-w-measure">
                    <ConceptBody id={p.target ?? p.subject} body={p.draft.body} />
                  </div>
                ) : (
                  <p className="text-muted-foreground">No draft to show.</p>
                )}
              </div>
              <div className="min-w-0 p-4 max-xl:border-t xl:border-l">
                <Facts>
                  <Fact name="Merges">{links}</Fact>
                  <Fact name="Check">
                    <DraftCheck support={p.support} />
                  </Fact>
                  {p.draft?.title && <Fact name="Title">{p.draft.title}</Fact>}
                  {p.draft?.description && <Fact name="Description">{p.draft.description}</Fact>}
                </Facts>
              </div>
            </div>
          </section>
        ) : (
          named.length > 0 && <p className="text-sm">{links}</p>
        )}
      </div>
    </>
  );
}

// A merge draft is agent-written, so Libro checks it against its two
// sources (convex/libro.ts checkDraft). Below 80 % it says something neither says.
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
