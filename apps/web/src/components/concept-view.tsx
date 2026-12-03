import { sentenceOf } from "@librocat/core/history";
import { CONCEPT_SOFT_LIMIT } from "@librocat/core/library";
import { sortByName } from "@librocat/core/order";
import { FileText, Paperclip } from "lucide-react";
import { cache } from "react";
import { ConceptBody } from "@/components/concept-body";
import { FileNotice } from "@/components/file-notice";
import { LocalDate, LocalMoment } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { RevisionChanges } from "@/components/revision-changes";
import { Fact, FactItem, FactList, FactRow, Facts } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/ui/collapsible";
import { NavLink } from "@/components/ui/nav-link";
import { Who } from "@/components/who";
import { changeHref, fileHref, todayFor } from "@/lib/explorer";
import { conceptHref, getConceptPage, whoWrote } from "@/lib/librocat";
import { itemHref, waitsLine } from "@/lib/need-words";
import { formatDate, link } from "@/lib/utils";

// The page and its tab title share one counted call per request.
export const conceptPage = cache((id: string, rev?: string) => getConceptPage(id, rev));

type Page = NonNullable<Awaited<ReturnType<typeof getConceptPage>>["data"]>;

/** The versions a concept's facts list at first; "Show all" brings the rest. */
const _VERSIONS_BESIDE = 5;

/**
 * A concept, the document in the explorer's pane: what waits on it (a
 * line, to its place in Needs you), a version's changes when the page read
 * one, and its text at the reading width; one over the soft limit says so
 * under it (the text scrolls with the pane). What it's filed as and tied
 * to is beside it, in the right side bar (ConceptFacts).
 */
/** `tz`: the zone the address carries (a History change's `?tz=`), which the server paints its dates in. */
export function ConceptView({ id, page, tz }: { id: string; page: Page; tz?: number }) {
  const concept = page.concept;
  if (!concept) return null;
  const read = page.revision ?? null;
  const snapshot = read?.snapshot ?? null;
  const body = ((snapshot ? snapshot.body : concept.body) ?? "").trim();
  const long = !snapshot && body.length > CONCEPT_SOFT_LIMIT;
  // What waits for a person on it: what its green dot in the tree and the lists stands for.
  // A waiting edit has its own line over this (Current | Proposed, on the page).
  const waiting = page.proposals.filter(
    (p) => p.route === "person" && p.kind !== "edit" && p.kind !== "delete",
  );
  return (
    <div className="flex flex-col gap-6 pb-6">
      {(waiting.length > 0 || (read && snapshot)) && (
        <div className="flex flex-col gap-2">
          {waiting.map((p) => (
            <FileNotice
              key={p.id}
              action={
                <ButtonLink href={itemHref(p)} variant="outline" size="sm" prefetch={false}>
                  Review
                </ButtonLink>
              }
            >
              {waitsLine(p.kind)}
            </FileNotice>
          ))}
          {read && snapshot && (
            <FileNotice
              waits={false}
              action={
                <ButtonLink href={conceptHref(id)} variant="outline" size="sm" prefetch={false}>
                  Current version
                </ButtonLink>
              }
            >
              Version {snapshot.revision}, from <LocalMoment at={snapshot.at} tz={tz} />.
            </FileNotice>
          )}
        </div>
      )}
      {read && snapshot && <RevisionChanges changes={read.changes} />}
      {body ? (
        <ConceptBody id={id} body={body} />
      ) : (
        <p className="text-sm text-muted-foreground">This concept is empty.</p>
      )}
      {long && (
        <p className="text-xs text-muted-foreground">
          Long concept: {body.length.toLocaleString("en-US")} characters. Ask your agent to split
          it.
        </p>
      )}
    </div>
  );
}

/**
 * What a concept is filed as and tied to, in the side bar beside its text:
 * its gist, folder, type, tags, review date, the files it cites, its links
 * out and in, and its versions (the latest five, then "Show all"), each a
 * link to the concept as that version left it. With a version read (a
 * change of History's): that version first (which, when, who), the way to
 * the current one, and the versions to step through.
 */
export function ConceptFacts({ id, page, tz }: { id: string; page: Page; tz?: number }) {
  const concept = page.concept;
  if (!concept) return null;
  const graph = page.graph;
  const titleOf = (nid: string) => graph?.nodes.find((n) => n.id === nid)?.title || nid;
  const exists = (nid: string) => graph?.nodes.find((n) => n.id === nid)?.exists ?? true;
  // One list of the concepts it is tied to, whichever way the link runs, each named once,
  // A to Z by title (the one order of names).
  const related = sortByName(
    [
      ...new Set(
        (graph?.edges ?? [])
          .filter((e) => e.src === id || e.dst === id)
          .map((e) => (e.src === id ? e.dst : e.src)),
      ),
    ].filter((nid) => nid !== id),
    titleOf,
  );
  const revisions = page.history?.revisions ?? [];
  const read = page.revision ?? null;
  // The version shown: the one read, else the newest.
  const shown = read?.snapshot.revision ?? String(revisions[0]?.revision ?? "");
  const whoOf = (r: (typeof revisions)[number]) =>
    r.libro ? "Libro" : [r.person, r.agent].filter(Boolean).join(", ") || "An agent";
  const list = (
    <ul className="flex flex-col gap-1">
      {revisions.map((r) => {
        const said = `${sentenceOf(r, r.changed.summary)}${r.approver ? ` Approved by ${r.approver}.` : ""}${r.imported_at ? ` Imported ${formatDate(r.imported_at)}.` : ""}`;
        return (
          <li key={r.revision} title={said} className="truncate">
            <NavLink
              href={changeHref(todayFor(0, r.at), r.revision, id)}
              prefetch={false}
              aria-current={shown === String(r.revision) ? "true" : undefined}
              className="underline-offset-4 hover:underline aria-[current=true]:font-medium"
            >
              {/* The time too: two versions of one day read apart. */}
              <LocalMoment at={r.at} tz={tz} />
              <span className="text-muted-foreground">
                {" · "}
                {whoOf(r)}
                {r.imported_at ? ", imported" : ""}
              </span>
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
  const newest = revisions[0];
  // The sum on one line; the list under it once asked for (one version is its own line).
  const versions = newest && (
    <Fact name="Versions">
      {revisions.length === 1 ? (
        list
      ) : (
        <Reveal
          summary={
            <>
              {revisions.length} versions
              <span className="block text-muted-foreground">
                Last changed <LocalDate at={newest.at} tz={tz} /> by {whoOf(newest)}
              </span>
            </>
          }
        >
          {list}
        </Reveal>
      )}
    </Fact>
  );
  if (read) {
    return (
      <Facts stacked>
        <Fact name="Viewing">
          <LocalMoment at={read.snapshot.at} tz={tz} />
          <span className="block text-muted-foreground">
            {sentenceOf(read.who, read.summary)}
            {read.who.approver && ` Approved by ${read.who.approver}.`}
            {read.importedAt && ` Imported ${formatDate(read.importedAt)}.`}
          </span>
          <NavLink href={conceptHref(id)} prefetch={false} className={link}>
            Current version
          </NavLink>
        </Fact>
        {versions}
      </Facts>
    );
  }
  // In one order everywhere: tags, sources, related, versions; inside each, names A to Z and
  // versions newest first. A part with nothing is left out.
  return (
    <Facts stacked>
      {concept.tags.length > 0 && (
        <Fact name="Tags">
          <span className="flex flex-wrap gap-1.5">
            {sortByName(concept.tags, (t) => t).map((tag) => (
              <Badge key={tag} variant="outline">
                {tag}
              </Badge>
            ))}
          </span>
        </Fact>
      )}
      {concept.stale_after && (
        <Fact name="Review by">
          {formatDate(concept.stale_after.slice(0, 10))}
          {concept.stale ? " (passed)" : ""}
        </Fact>
      )}
      {concept.stored_sources.length > 0 && (
        <Fact name="Sources">
          <FactList>
            {sortByName(concept.stored_sources, (s) => s.title).map((s) => (
              <FactRow key={s.id} href={fileHref(s.id)} title={s.title} icon={<Paperclip />} />
            ))}
          </FactList>
        </Fact>
      )}
      {related.length > 0 && (
        <Fact name="Related">
          <FactList>
            {related.map((nid) =>
              exists(nid) ? (
                <FactRow
                  key={nid}
                  href={conceptHref(nid)}
                  title={titleOf(nid)}
                  icon={<FileText />}
                />
              ) : (
                <FactItem key={nid} title={`${nid} (missing)`}>
                  <span className="text-muted-foreground">{nid} (missing)</span>
                </FactItem>
              ),
            )}
          </FactList>
        </Fact>
      )}
      {versions}
    </Facts>
  );
}

/**
 * A concept's meta line, under its title: "Updated Dec 1, 2026 by maya
 * with Claude Code."
 */
export function ConceptMeta({
  concept,
  tz,
}: {
  concept: { authors?: string[]; updated_at?: number | null; created_at?: number | null };
  tz?: number;
}) {
  const at = concept.updated_at ?? concept.created_at;
  const by = writtenBy(concept.authors);
  if (!at && !by) return null;
  return (
    <>
      {at ? (
        <>
          Updated <LocalDate at={at} tz={tz} />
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
