import { sentenceOf } from "@librocat/core/history";
import { AlertTriangle, Download, History, Paperclip } from "lucide-react";
import { cache, Fragment } from "react";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { ErrorAlert } from "@/components/error-alert";
import type { Entry } from "@/components/history-entry";
import { HistoryToggle } from "@/components/history-toggle";
import { LocalDate, LocalMoment } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { ReviewShelf } from "@/components/review-shelf";
import { RevisionChanges } from "@/components/revision-changes";
import { Fact, Facts, Section, Sections } from "@/components/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemGroupLabel,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { NavLink } from "@/components/ui/nav-link";
import { Who } from "@/components/who";
import { agentMark } from "@/lib/agent-policy";
import {
  conceptHref,
  getConceptPage,
  type History as HistoryOf,
  sourceHref,
  whoWrote,
} from "@/lib/librocat";
import { shelfHref, shelfName, shelfOf } from "@/lib/shelves";
import { formatDate, link } from "@/lib/utils";

// The page, its tab title, and the open row share one counted call per request.
export const conceptPage = cache((id: string, rev?: string) => getConceptPage(id, rev));

/**
 * A concept in one view, the same pieces wherever it opens: its text at
 * the reading width, then, under a hairline, the sections Settings uses
 * (section.tsx): Details (its shelf, tags, review date and links, as named
 * facts), History (its versions, opening in place) and Files (what it
 * keeps). Opened in the Library's list under its row, and on its own page
 * (concepts/[...id]) under the page's header, which says who wrote it and
 * when (ConceptMeta) as the row does.
 */
export async function ConceptView({
  id,
  rev,
  libro,
  brief = false,
  page: ownPage = false,
}: {
  id: string;
  rev?: string;
  libro?: string;
  /** On its own page: Details also has its description (a row shows it as its line). */
  page?: boolean;
  /** Opened inside a Needs you row: its text, its line, and its links; the decision is the row's. */
  brief?: boolean;
}) {
  const { data: page, error } = await conceptPage(id, rev);
  // While the library approves changes, only its Admins decide (as in Needs you).
  const decides = page?.decides ?? true;
  const concept = page?.concept ?? null;
  const graph = page?.graph ?? null;
  const history = page?.history ?? null;
  const read = page?.revision ?? null;
  const snapshot = read?.snapshot ?? null;
  if (error) {
    return <ErrorAlert>{error}</ErrorAlert>;
  }
  if (!concept) return null;

  const outbound = (graph?.edges ?? []).filter((e) => e.src === id).map((e) => e.dst);
  const inbound = (graph?.edges ?? []).filter((e) => e.dst === id).map((e) => e.src);
  const titleOf = (nid: string) => graph?.nodes.find((n) => n.id === nid)?.title || nid;
  const exists = (nid: string) => graph?.nodes.find((n) => n.id === nid)?.exists ?? false;
  const body = (snapshot ? snapshot.body : concept.body) ?? "";
  const proposals = page?.proposals ?? [];
  const back = conceptHref(id);

  const revisions = history?.revisions ?? [];
  const downloads = page?.downloads ?? {};

  // What it is, as named facts, each only when it has one. Who wrote it and
  // when are its page's meta line and its row's right side, not said again.
  const facts: [string, React.ReactNode][] = [
    ...(ownPage && concept.description
      ? [["Description", concept.description] as [string, string]]
      : []),
    [
      "Shelf",
      <NavLink
        key="shelf"
        href={shelfHref(shelfOf(concept.id))}
        prefetch={false}
        className={link}
        {...agentMark("library.shelf")}
      >
        {shelfName(shelfOf(concept.id))}
      </NavLink>,
    ],
    ...(concept.tags.length ? [["Tags", concept.tags.join(", ")] as [string, string]] : []),
    ...(concept.stale_after
      ? [
          [
            "Review by",
            `${formatDate(concept.stale_after.slice(0, 10))}${concept.stale ? " (passed)" : ""}`,
          ] as [string, string],
        ]
      : []),
    ...(outbound.length > 0
      ? [
          [
            "Links to",
            <Joined
              key="out"
              items={outbound.map((nid) => ({ id: nid, title: titleOf(nid), ok: exists(nid) }))}
            />,
          ] as [string, React.ReactNode],
        ]
      : []),
    ...(inbound.length > 0
      ? [
          [
            "Linked from",
            <Joined
              key="in"
              items={inbound.map((nid) => ({ id: nid, title: titleOf(nid), ok: true }))}
            />,
          ] as [string, React.ReactNode],
        ]
      : []),
  ];
  const files = brief ? [] : concept.stored_sources;
  return (
    <div className="flex flex-col gap-section">
      {libro && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertDescription>
            {libro === "date"
              ? "Pick a review date after today."
              : "That decision couldn't be saved. Please try again."}
          </AlertDescription>
        </Alert>
      )}
      {!brief && proposals.length > 0 && (
        <div className="flex flex-col gap-2">
          <ItemGroupLabel>Needs you</ItemGroupLabel>
          <ReviewShelf
            items={proposals}
            titles={page?.titles ?? {}}
            back={back}
            self={id}
            decides={decides}
          />
        </div>
      )}
      {read && snapshot && (
        <>
          <Alert>
            <History />
            <AlertDescription>
              You're reading revision {snapshot.revision}, from <LocalMoment at={snapshot.at} />.{" "}
              {sentenceOf(read.who, read.summary)}
              {read.who.approver && ` Approved by ${read.who.approver}.`}
              {read.importedAt && ` Imported ${formatDate(read.importedAt)}.`}{" "}
              <NavLink href={conceptHref(id)} prefetch={false}>
                Back to the current version
              </NavLink>
            </AlertDescription>
          </Alert>
          {read.changes.previous !== "none" && <RevisionChanges changes={read.changes} />}
        </>
      )}
      {body.trim() ? (
        <ConceptBody id={id} body={body} />
      ) : (
        <p className="text-sm text-muted-foreground">This concept is empty.</p>
      )}
      {/* What it is, its versions and its files: sections under a hairline, as Settings'. */}
      <Sections ruled>
        {facts.length > 0 && (
          <Section title="Details">
            <Facts>
              {facts.map(([name, value]) => (
                <Fact key={name} name={name}>
                  {value}
                </Fact>
              ))}
            </Facts>
          </Section>
        )}
        {!brief && revisions.length > 0 && (
          <Section title="History">
            <HistoryToggle
              entries={revisions.map((r) => entryOf(id, r))}
              total={Number(revisions[0]?.revision ?? revisions.length)}
            />
          </Section>
        )}
        {files.length > 0 && (
          <Section title="Files">
            <ItemGroup>
              {files.map((s) => (
                <Item key={s.id} variant="flush" size="sm">
                  <ItemMedia variant="icon">
                    <Paperclip />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="max-w-full">
                      <NavLink
                        href={`${sourceHref(s.id)}?back=concepts`}
                        className={`truncate ${link}`}
                        prefetch={false}
                      >
                        {s.title}
                      </NavLink>
                    </ItemTitle>
                  </ItemContent>
                  {downloads[s.id] && (
                    <ItemActions>
                      <ButtonLink href={downloads[s.id] ?? ""} variant="outline" size="sm" download>
                        <Download /> Download
                      </ButtonLink>
                    </ItemActions>
                  )}
                </Item>
              ))}
            </ItemGroup>
          </Section>
        )}
      </Sections>
    </div>
  );
}

type Revision = HistoryOf["revisions"][number];

/** A revision as History tells it: "Maya, with Claude Code, updated the body and tags." */
function entryOf(id: string, r: Revision): Entry {
  return {
    key: r.revision,
    id,
    revision: r.revision,
    sentence: sentenceOf(r, r.changed.summary),
    at: r.at,
    approver: r.approver ?? null,
    importedAt: r.imported_at ?? null,
  };
}

/** Only a status worth a glance gets a badge: a stable concept needs none. */
export const STATUS_LABEL: Record<string, string> = { draft: "Draft", deprecated: "Retired" };

/**
 * A concept's meta line, under its page's title: "Updated Dec 1, 2026 by
 * maya with Claude Code." (a person with no name by the part of their
 * email before the @; the whole of it in the title).
 */
export function ConceptMeta({
  concept,
}: {
  concept: { authors?: string[]; updated_at?: number | null; created_at?: number | null };
}) {
  const at = concept.updated_at ?? concept.created_at;
  const by = writtenBy(concept.authors);
  if (!at && !by) return null;
  return (
    <>
      {at ? (
        <>
          Updated <LocalDate at={at} />
        </>
      ) : (
        "Written"
      )}
      {by && (
        <>
          {" "}
          by <Who>{by}</Who>
        </>
      )}
      .
    </>
  );
}

/**
 * The people (by email) and the agents that wrote the concept, said as
 * History says each revision's ("maya@acme.test with Claude Code").
 * Libro's own work reads as Libro. Null when nothing says.
 */
function writtenBy(authors: string[] | undefined): string | null {
  const people: string[] = [];
  const agents: string[] = [];
  for (const a of authors ?? []) {
    if (a.startsWith("human:")) people.push(a.slice("human:".length));
    else if (a.startsWith("process:")) agents.push(a === "process:agent" ? "an agent" : "Libro");
    else if (a !== "agent") agents.push(a);
  }
  const uniq = (xs: string[]) => [...new Set(xs)].join(", ") || null;
  return people.length || agents.length ? whoWrote(uniq(people), uniq(agents)) : null;
}

/** Concepts named in a line, comma-separated, each opening beside the page. */
function Joined({ items }: { items: { id: string; title: string; ok: boolean }[] }) {
  return items.map((l, i) => (
    <Fragment key={l.id}>
      {i > 0 && ", "}
      {l.ok ? <ConceptLink id={l.id}>{l.title}</ConceptLink> : <span>{l.id} (missing)</span>}
    </Fragment>
  ));
}
