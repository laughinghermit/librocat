import { sentenceOf } from "@librocat/core/history";
import { AlertTriangle, Download, History } from "lucide-react";
import { cache, Fragment } from "react";
import { Capped } from "@/components/capped";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { LocalDate, LocalMoment } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { RevisionChanges } from "@/components/revision-changes";
import { Fact, Facts } from "@/components/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Details } from "@/components/ui/collapsible";
import { NavLink } from "@/components/ui/nav-link";
import { Who } from "@/components/who";
import { changeHref, dirOf, fileHref, folderHref, todayFor } from "@/lib/explorer";
import { conceptHref, getConceptPage, whoWrote } from "@/lib/librocat";
import { itemHref } from "@/lib/need-words";
import { formatDate, link } from "@/lib/utils";

// The page and its tab title share one counted call per request.
export const conceptPage = cache((id: string, rev?: string) => getConceptPage(id, rev));

type Page = NonNullable<Awaited<ReturnType<typeof getConceptPage>>["data"]>;

/** The versions a concept's facts list at first; "Show all" brings the rest. */
const VERSIONS_BESIDE = 5;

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

/**
 * A concept, the file alone in the explorer's pane: what waits on it (a
 * line, to its place in Needs you), a version's changes when the address
 * names one (`?rev=`), its text at the reading width, and one quiet
 * "Details" that opens to what it's filed as: folder, tags, review date,
 * links, files, and its versions, each a link to what that version changed.
 */
export function ConceptView({ id, page }: { id: string; page: Page }) {
  const concept = page.concept;
  if (!concept) return null;
  const read = page.revision ?? null;
  const snapshot = read?.snapshot ?? null;
  const body = (snapshot ? snapshot.body : concept.body) ?? "";
  // What waits for a person on it: what its green dot in the tree and the lists stands for.
  // A waiting edit has its own line over this (Current | Proposed, on the page).
  const waiting = page.proposals.filter(
    (p) => p.route === "person" && p.kind !== "edit" && p.kind !== "delete",
  );
  return (
    <div className="flex flex-col gap-6 pb-6">
      {waiting.length > 0 && (
        <Alert>
          <AlertTriangle />
          <AlertDescription>
            Needs you:{" "}
            {waiting.map((p, i) => (
              <Fragment key={p.id}>
                {i > 0 && ", "}
                <NavLink href={itemHref(p)} prefetch={false}>
                  {WAITS[p.kind] ?? "a decision"}
                </NavLink>
              </Fragment>
            ))}
            .
          </AlertDescription>
        </Alert>
      )}
      {read && snapshot && (
        <>
          <Alert>
            <History />
            <AlertDescription>
              Version {snapshot.revision}, from <LocalMoment at={snapshot.at} />.{" "}
              {sentenceOf(read.who, read.summary)}
              {read.who.approver && ` Approved by ${read.who.approver}.`}
              {read.importedAt && ` Imported ${formatDate(read.importedAt)}.`}{" "}
              <NavLink href={conceptHref(id)} prefetch={false}>
                The current version
              </NavLink>
            </AlertDescription>
          </Alert>
          <RevisionChanges changes={read.changes} />
        </>
      )}
      {body.trim() ? (
        <ConceptBody id={id} body={body} />
      ) : (
        <p className="text-sm text-muted-foreground">This concept is empty.</p>
      )}
      <Details>
        <ConceptFacts id={id} page={page} />
      </Details>
    </div>
  );
}

/**
 * What a concept is filed as and tied to: its description, type, folder,
 * tags, review date, links out and in, the files it cites, and its
 * versions, each a link to what that version changed. `stacked`: in the
 * narrow column beside the text.
 */
export function ConceptFacts({
  id,
  page,
  stacked = false,
}: {
  id: string;
  page: Page;
  stacked?: boolean;
}) {
  const concept = page.concept;
  if (!concept) return null;
  const graph = page.graph;
  // A concept linked twice (in its text and as a source) is named once.
  const outbound = [...new Set((graph?.edges ?? []).filter((e) => e.src === id).map((e) => e.dst))];
  const inbound = [...new Set((graph?.edges ?? []).filter((e) => e.dst === id).map((e) => e.src))];
  const titleOf = (nid: string) => graph?.nodes.find((n) => n.id === nid)?.title || nid;
  const exists = (nid: string) => graph?.nodes.find((n) => n.id === nid)?.exists ?? false;
  const revisions = page.history?.revisions ?? [];
  const downloads = page.downloads ?? {};
  const dir = dirOf(concept.id);
  return (
    <Facts stacked={stacked}>
      {concept.description && <Fact name="Description">{concept.description}</Fact>}
      <Fact name="Type">{concept.type}</Fact>
      <Fact name="Folder">
        <NavLink href={folderHref(dir)} prefetch={false} className={link}>
          {dir || "Concepts"}
        </NavLink>
      </Fact>
      {concept.tags.length > 0 && <Fact name="Tags">{concept.tags.join(", ")}</Fact>}
      {concept.stale_after && (
        <Fact name="Review by">
          {formatDate(concept.stale_after.slice(0, 10))}
          {concept.stale ? " (passed)" : ""}
        </Fact>
      )}
      {outbound.length > 0 && (
        <Fact name="Links to">
          <Joined
            items={outbound.map((nid) => ({ id: nid, title: titleOf(nid), ok: exists(nid) }))}
          />
        </Fact>
      )}
      {inbound.length > 0 && (
        <Fact name="Linked from">
          <Joined items={inbound.map((nid) => ({ id: nid, title: titleOf(nid), ok: true }))} />
        </Fact>
      )}
      {concept.stored_sources.length > 0 && (
        <Fact name="Sources">
          <ul className="flex flex-col gap-1">
            {concept.stored_sources.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3">
                <NavLink href={fileHref(s.id)} prefetch={false} className={link}>
                  {s.title}
                </NavLink>
                {downloads[s.id] && (
                  <ButtonLink href={downloads[s.id] ?? ""} variant="ghost" size="xs" download>
                    <Download /> Download
                  </ButtonLink>
                )}
              </li>
            ))}
          </ul>
        </Fact>
      )}
      {revisions.length > 0 && (
        <Fact name="History">
          <ol className="flex flex-col gap-1">
            <Capped limit={VERSIONS_BESIDE} list>
              {revisions.map((r) => (
                <li key={r.revision}>
                  <NavLink
                    href={changeHref(todayFor(0, r.at), r.revision, id)}
                    prefetch={false}
                    className="underline-offset-4 hover:underline"
                  >
                    {sentenceOf(r, r.changed.summary)}
                  </NavLink>
                  {r.approver && ` Approved by ${r.approver}.`}
                  {r.imported_at && ` Imported ${formatDate(r.imported_at)}.`}{" "}
                  <span className="text-muted-foreground">
                    <LocalDate at={r.at} />
                  </span>
                </li>
              ))}
            </Capped>
          </ol>
        </Fact>
      )}
    </Facts>
  );
}

/**
 * A concept's meta line, under its title: "Updated Dec 1, 2026 by maya
 * with Claude Code."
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

/** Concepts named in a line, comma-separated, each a link to it. */
function Joined({ items }: { items: { id: string; title: string; ok: boolean }[] }) {
  return items.map((l, i) => (
    <Fragment key={l.id}>
      {i > 0 && ", "}
      {l.ok ? <ConceptLink id={l.id}>{l.title}</ConceptLink> : <span>{l.id} (missing)</span>}
    </Fragment>
  ));
}
