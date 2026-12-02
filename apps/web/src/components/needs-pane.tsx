import { AlertTriangle } from "lucide-react";
import { redirect } from "next/navigation";
import {
  approveAll,
  decideChange,
  decideProposal,
  dismissGap,
} from "@/app/dashboard/libro/actions";
import { dismissNote } from "@/app/dashboard/note-actions";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { CopyButton } from "@/components/copy-button";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, FileHead, Pane, PaneLine } from "@/components/explorer-pane";
import { LocalDate, Stamp } from "@/components/local-date";
import { type NeedAction, NeedActions } from "@/components/need-actions";
import { RequestView } from "@/components/request-view";
import { Fact, Facts } from "@/components/section";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ChangeLetter, GridLink } from "@/components/ui/grid";
import { Input } from "@/components/ui/input";
import { agentMark } from "@/lib/agent-policy";
import {
  AGENT_GROUP,
  changeMark,
  fileHref,
  folderHref,
  folderLabel,
  NEED_GROUPS,
  NEEDS,
  needGroup,
  needSlug,
  needsHref,
  searchHref,
} from "@/lib/explorer";
import { ago } from "@/lib/groups";
import { conceptHref, getNeeds, getTree, type Need } from "@/lib/librocat";
import { needHasPage } from "@/lib/location-url";
import { isChange, itemHref, nameOf, noteHref } from "@/lib/need-words";
import { SURE_NOUNS, sureGroups, workedBy } from "@/lib/review-groups";
import { needKids } from "@/lib/tree-nodes";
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
        label: `Set ${formatDate(p.target)}`,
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
 * Needs you, a folder like any other (docs/design.md, "Needs you"): its
 * groups first (what the person is asked to do, and what waits for an
 * agent), then the items, each with its decision in the last column and
 * the rest behind "⋯". A group narrows to its own items; an item opens
 * alone, to read before deciding. One counted call (convex/explorer.ts
 * needs); a change request's page is a query of its own.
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
  const top: Crumb = { label: "Needs you", href: slug ? NEEDS : undefined };
  const group = needGroup(slug);
  const named = slug === AGENT_GROUP.slug ? AGENT_GROUP : NEED_GROUPS.find((g) => g.slug === slug);
  if (item && slug === "approve") {
    return (
      <RequestView
        id={item}
        libro={libro}
        crumbs={[top, { label: "Approve changes", href: needsHref("approve") }]}
      />
    );
  }
  const [{ data, error }, { data: tree }] = await Promise.all([getNeeds(group), getTree()]);
  const crumbs: Crumb[] = named
    ? [top, { label: named.label, href: item ? needsHref(named.slug) : undefined }]
    : [top];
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
    const back = needsHref(slug);
    return (
      <Pane
        file={!!p}
        wide={!!p}
        crumbs={[...crumbs, { label: p ? nameOf(p, data.titles) : "Decided" }]}
        here={{ kids: needKids(data, !group) }}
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

  const here = needsHref(slug);
  const who = reader ? "" : "An Admin approves this";
  const itemRow = (p: Need): ListRow => {
    const [primary, ...more] = actionsOf(p, here, null);
    const worked = workedBy(p);
    // With something to read (a diff, a draft) it opens alone; else the row is all of it:
    // its one sentence under its name, the concept to check in Where, its decision at the end.
    const paged = needHasPage(p.kind);
    const several = isChange(p) && "changes" in p && (p.changes ?? 1) > 1;
    const letter = changeMark(p.kind);
    const decide =
      (decides || ("yours" in p && p.yours)) && p.route === "person" ? (
        <NeedActions primary={primary} more={more} />
      ) : undefined;
    return {
      key: p.id,
      // A row-only item's address is its group's, with its panel open (`?item=`).
      href: itemHref(p),
      // Nothing more to read than the row says: its details open beside the list, with
      // the same decision (the row keeps its own, for the fewest presses).
      ...(paged
        ? {}
        : {
            expands: {
              open: itemHref(p),
              spot: { value: `need:${p.id}`, parent: `needs/${slug}` },
              panel: {
                description: p.reason,
                body: (
                  <Facts>
                    {p.kind !== "synonym" && (
                      <Fact name="Concept">
                        <GridLink href={conceptHref(p.subject)}>
                          {data.titles[p.subject] ?? p.subject}
                        </GridLink>
                      </Fact>
                    )}
                    {p.dir && (
                      <Fact name="Folder">
                        <GridLink href={folderHref(p.dir)}>{p.dir}</GridLink>
                      </Fact>
                    )}
                    <Fact name="Since">
                      <LocalDate at={p.created_at} />
                    </Fact>
                    {p.sure && SURE_NOUNS[p.kind] && <Fact name="Libro">Libro is sure</Fact>}
                  </Facts>
                ),
                footer: decide,
              },
            },
          }),
      id: p.id,
      // A request of several is a folder of its changed files.
      icon: several ? "folder" : isChange(p) ? "change" : "concept",
      name: nameOf(p, data.titles),
      // A change an agent wrote for a person's note says whose, and their words.
      ...("note" in p && p.note
        ? { line: `${p.note.by} asked: ${p.note.text}` }
        : paged
          ? {}
          : { line: p.reason }),
      badge: isChange(p) ? (
        <>
          {!several && letter && <ChangeLetter mark={letter} />}
          {"out_of_date" in p && p.out_of_date && <Badge variant="outline">Out of date</Badge>}
          {"yours" in p && p.yours && <Badge variant="outline">Yours</Badge>}
        </>
      ) : p.sure && SURE_NOUNS[p.kind] ? (
        <Badge variant="outline">Libro is sure</Badge>
      ) : worked ? (
        <Badge variant="outline">
          {worked.at === undefined ? worked.text : `${worked.text} ${ago(worked.at)}`}
        </Badge>
      ) : undefined,
      cells: [
        paged ? (
          p.dir ? (
            <GridLink key="dir" href={folderHref(p.dir)}>
              {p.dir}
            </GridLink>
          ) : (
            ""
          )
        ) : p.kind === "synonym" ? (
          ""
        ) : (
          // The concept it's about, to check before deciding.
          <GridLink key="concept" href={conceptHref(p.subject)}>
            {data.titles[p.subject] ?? p.subject}
          </GridLink>
        ),
        <Stamp key="at" at={p.created_at} />,
        who,
      ],
      // A request is its asker's to withdraw, whoever may approve here.
      actions: decide,
    };
  };

  const person = data.items.filter((p) => p.route === "person");
  const waiting = data.waiting_for_agent;
  let rows: ListRow[];
  if (slug === AGENT_GROUP.slug) {
    const dismissRow = (kind: "question" | "source", key: string) =>
      reader ? undefined : (
        <NeedActions
          primary={{
            label: "Dismiss",
            run: dismissGap.bind(null, kind, key),
            control: "needs.dismiss",
          }}
        />
      );
    rows = [
      ...waiting.questions.map(
        (g): ListRow => ({
          key: `gap:${g.key}`,
          href: searchHref(g.text),
          id: g.text,
          icon: "question",
          name: g.text,
          badge: (
            <Badge variant="outline">
              {g.count > 1 ? `Asked ${g.count} times` : "No answer yet"}
            </Badge>
          ),
          cells: ["", <Stamp key="at" at={g.at} />, ""],
          actions: dismissRow("question", g.key),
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
          line: `${n.by} asked for a change to ${n.target.title}.`,
          cells: [
            <GridLink key="on" href={noteHref(n.target)}>
              {n.target.title}
            </GridLink>,
            <Stamp key="at" at={n.at} />,
            "",
          ],
          actions: reader ? undefined : (
            <NeedActions
              primary={{
                label: "Dismiss",
                run: dismissNote.bind(null, n.id),
                control: "needs.dismiss",
              }}
            />
          ),
        }),
      ),
      ...waiting.files.map(
        (w): ListRow => ({
          key: `file:${w.id}`,
          href: fileHref(w.id),
          id: w.id,
          icon: "file",
          name: w.title,
          badge: <Badge variant="outline">No concept cites it yet</Badge>,
          cells: ["", <Stamp key="at" at={w.at} />, ""],
          actions: dismissRow("source", w.id),
        }),
      ),
      ...data.items.filter((p) => p.route === "agent").map(itemRow),
    ];
  } else if (group) {
    rows = person.map(itemRow);
  } else {
    // How long a group's oldest item has waited, as its date; none known: nothing.
    const oldest = (times: number[]) =>
      times.length > 0 ? <Stamp key="at" at={Math.min(...times)} /> : "";
    const inGroup = (g: string) => person.filter((p) => p.group === g);
    const groups: ListRow[] = data.groups
      .filter((g) => g.count > 0)
      .map((g) => {
        const words = NEED_GROUPS.find((x) => x.group === g.group);
        return {
          key: `group:${g.group}`,
          href: needsHref(words?.slug),
          id: g.group,
          icon: "folder",
          name: g.label,
          label: folderLabel(g.label, g.count, "item"),
          line: words?.line ?? "",
          cells: [String(g.count), oldest(inGroup(g.group).map((p) => p.created_at))],
        };
      });
    if (waiting.count > 0) {
      groups.push({
        key: "group:agent",
        href: needsHref(AGENT_GROUP.slug),
        id: AGENT_GROUP.slug,
        icon: "folder",
        name: AGENT_GROUP.label,
        label: folderLabel(AGENT_GROUP.label, waiting.count, "item"),
        line: tree?.agentConnected ? AGENT_GROUP.line : "No agent is connected yet",
        cells: [
          String(waiting.count),
          oldest([
            ...waiting.questions.map((g) => g.at),
            ...waiting.files.map((w) => w.at),
            ...(waiting.asks ?? []).map((n) => n.at),
          ]),
        ],
      });
    }
    // The root is its groups, as folders; an item is listed in its group, once.
    rows = groups;
  }

  // "Approve all", in a group: each kind Libro is sure of two or more of, and an Admin's new concepts.
  const inGroup = group ? person : [];
  const adds =
    tree?.role === "admin"
      ? inGroup.filter((p) => p.kind === "add" && !("changes" in p && (p.changes ?? 1) > 1))
      : [];
  const bulk = decides && group && (
    <>
      {adds.length > 1 && (
        <form
          action={approveAll.bind(
            null,
            adds.map((p) => p.id),
            false,
          )}
        >
          <SubmitButton size="sm" variant="outline" {...agentMark("needs.bulk")}>
            Approve {adds.length} new concepts
          </SubmitButton>
        </form>
      )}
      {sureGroups(inGroup).map((g) => (
        <form key={g.kind} action={approveAll.bind(null, g.ids, true)}>
          <SubmitButton size="sm" variant="outline" {...agentMark("needs.bulk")}>
            Approve {g.ids.length} sure {g.noun}
          </SubmitButton>
        </form>
      ))}
    </>
  );
  const prompt = slug === AGENT_GROUP.slug && !tree?.agentConnected && !reader && (
    <CopyButton value={WAITING_PROMPT} text="Copy prompt" />
  );
  // The address names a row-only item (`?item=`): its panel is open.
  const openedPanel = focus ? rows.find((r) => r.key === focus)?.expands?.panel : undefined;
  const opened = focus && openedPanel ? { key: focus, panel: openedPanel } : undefined;
  return (
    <Pane
      crumbs={crumbs}
      actions={bulk || prompt || undefined}
      here={{
        ...(landing ? { value: "needs" } : {}),
        ...(focus && slug && rows.some((r) => r.key === focus)
          ? { value: `need:${focus}`, parent: `needs/${slug}` }
          : {}),
        kids: needKids(data, !group),
      }}
    >
      {failed}
      {rows.length === 0 ? (
        <PaneLine>
          {slug
            ? "Nothing waits here."
            : "Nothing needs you. Agents and Libro prepare; you decide what they bring here."}
        </PaneLine>
      ) : (
        <ExplorerList
          head={
            slug
              ? [
                  { label: "Name" },
                  { label: "Where", kind: "where" },
                  { label: "Since", kind: "date" },
                  { label: slug === AGENT_GROUP.slug ? "Dismiss" : "Decide", kind: "actions" },
                ]
              : // The root lists its groups: how many each holds, and since when its oldest waits.
                [
                  { label: "Name" },
                  { label: "Items", kind: "count" },
                  { label: "Oldest", kind: "date" },
                ]
          }
          rows={rows}
          base={here}
          focus={focus}
          opened={opened}
        />
      )}
    </Pane>
  );
}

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
              {p.reason}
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
