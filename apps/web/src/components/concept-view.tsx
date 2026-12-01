import { sentenceOf } from "@librocat/core/history";
import { AlertTriangle, Download, History, Paperclip } from "lucide-react";
import Link from "next/link";
import { cache, Fragment } from "react";
import { ButtonLink } from "@/components/button-link";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { ErrorAlert } from "@/components/error-alert";
import type { Entry } from "@/components/history-entry";
import { HistoryToggle } from "@/components/history-toggle";
import { LocalMoment } from "@/components/local-date";
import { ReviewShelf } from "@/components/review-shelf";
import { RevisionChanges } from "@/components/revision-changes";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemGroupLabel,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import {
  conceptHref,
  getConceptPage,
  type History as HistoryOf,
  shelfOf,
  sourceHref,
  whoWrote,
} from "@/lib/librocat";
import { formatDate, link } from "@/lib/utils";

// The page, its tab title, and the open row share one counted call per request.
export const conceptPage = cache((id: string, rev?: string) => getConceptPage(id, rev));

/**
 * A concept, opened in the Library's list, in one view: its text, one line
 * of what it is (its versions open under it), its links, and its kept
 * files. With `close` when it
 * opens above the list, because its row isn't on this page of it.
 */
export async function ConceptView({
  id,
  rev,
  libro,
  close,
  brief = false,
}: {
  id: string;
  rev?: string;
  libro?: string;
  /** Where Close goes, when it opens above the list: then it shows its title too. */
  close?: string;
  /** Opened inside a Needs you row: its text, its line, and its links; the decision is the row's. */
  brief?: boolean;
}) {
  const titled = close !== undefined;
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

  // What it is, as named facts, not a run of dots: each only when it has one.
  const facts: [string, React.ReactNode][] = [
    ["Written by", writtenBy(concept.authors)],
    ["Updated", dateOf(concept.updated_at ?? concept.created_at)],
    ...(shelfOf(concept.id) ? [["Shelf", shelfOf(concept.id)] as [string, string]] : []),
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
  const content = (
    <div className="flex flex-col gap-4">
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
              <Link href={conceptHref(id)} prefetch={false}>
                Back to the current version
              </Link>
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
      <div className="flex flex-col gap-1">
        <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
          {facts.map(([name, value]) => (
            <Fragment key={name}>
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="min-w-0">{value}</dd>
            </Fragment>
          ))}
        </dl>
        {!brief && revisions.length > 0 && (
          <HistoryToggle
            entries={revisions.map((r) => entryOf(id, r))}
            total={Number(revisions[0]?.revision ?? revisions.length)}
          />
        )}
      </div>
      {!brief && concept.stored_sources.length > 0 && (
        <ItemGroup>
          {concept.stored_sources.map((s) => (
            <Item key={s.id} variant="flush" size="sm">
              <ItemMedia variant="icon">
                <Paperclip />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="max-w-full">
                  <Link href={sourceHref(s.id)} className={`truncate ${link}`} prefetch={false}>
                    {s.title}
                  </Link>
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
      )}
    </div>
  );

  if (!titled) return content;
  // Opened above the list (its row is on another page of it): its title, and Close.
  return (
    <section className="flex flex-col gap-inner border-y py-inner">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="type-subtitle">
            {concept.title || concept.id}{" "}
            {STATUS_LABEL[concept.status] && (
              <Badge variant="outline">{STATUS_LABEL[concept.status]}</Badge>
            )}
          </h2>
          {concept.description && (
            <p className="text-sm text-muted-foreground">{concept.description}</p>
          )}
        </div>
        <ButtonLink href={close} variant="ghost" size="sm" scroll={false} prefetch={false}>
          Close
        </ButtonLink>
      </div>
      {content}
    </section>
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
const STATUS_LABEL: Record<string, string> = { draft: "Draft", deprecated: "Retired" };

const dateOf = (ms?: number | null) => (ms ? formatDate(ms) : "—");

/**
 * Author entry: the people (by email) and the agents that wrote the
 * concept, said as History says each revision's ("maya@acme.test with
 * Claude Code"). Libro's own work reads as Libro.
 */
function writtenBy(authors: string[] | undefined): string {
  const people: string[] = [];
  const agents: string[] = [];
  for (const a of authors ?? []) {
    if (a.startsWith("human:")) people.push(a.slice("human:".length));
    else if (a.startsWith("process:")) agents.push(a === "process:agent" ? "an agent" : "Libro");
    else if (a !== "agent") agents.push(a);
  }
  const uniq = (xs: string[]) => [...new Set(xs)].join(", ") || null;
  return people.length || agents.length ? whoWrote(uniq(people), uniq(agents)) : "—";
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
