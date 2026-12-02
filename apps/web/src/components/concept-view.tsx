import { sentenceOf } from "@librocat/core/history";
import { CONCEPT_SOFT_LIMIT } from "@librocat/core/library";
import { cache } from "react";
import { ConceptBody } from "@/components/concept-body";
import { ConceptLink } from "@/components/concept-link";
import { FileNotice } from "@/components/file-notice";
import { LocalDate, LocalMoment, Stamp } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { RevisionChanges } from "@/components/revision-changes";
import { Fact, FactItem, FactList, Facts } from "@/components/section";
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
const _VERSIONS_BESIDE = 5;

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
 * A concept, the document in the explorer's pane: what waits on it (a
 * line, to its place in Needs you), a version's changes when the page read
 * one, and its text at the reading width; one over the soft limit says so
 * under it (the text scrolls with the pane). What it's filed as and tied
 * to is beside it, in the right side bar (ConceptFacts).
 */
export function ConceptView({ id, page }: { id: string; page: Page }) {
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
              Needs you: {WAITS[p.kind] ?? "a decision"}.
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
              Version {snapshot.revision}, from <LocalMoment at={snapshot.at} />.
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
export function ConceptFacts({ id, page }: { id: string; page: Page }) {
  const concept = page.concept;
  if (!concept) return null;
  const graph = page.graph;
  // A concept linked twice (in its text and as a source) is named once.
  const outbound = [...new Set((graph?.edges ?? []).filter((e) => e.src === id).map((e) => e.dst))];
  const inbound = [...new Set((graph?.edges ?? []).filter((e) => e.dst === id).map((e) => e.src))];
  const titleOf = (nid: string) => graph?.nodes.find((n) => n.id === nid)?.title || nid;
  const exists = (nid: string) => graph?.nodes.find((n) => n.id === nid)?.exists ?? false;
  const revisions = page.history?.revisions ?? [];
  const _downloads = page.downloads ?? {};
  const dir = dirOf(concept.id);
  const read = page.revision ?? null;
  // The version shown: the one read, else the newest.
  const shown = read?.snapshot.revision ?? String(revisions[0]?.revision ?? "");
  const versions = revisions.length > 0 && (
    <Fact name="Versions">
      <FactList>
        {revisions.map((r) => {
          const said = `${sentenceOf(r, r.changed.summary)}${r.approver ? ` Approved by ${r.approver}.` : ""}${r.imported_at ? ` Imported ${formatDate(r.imported_at)}.` : ""}`;
          return (
            <FactItem key={r.revision} title={said}>
              <NavLink
                href={changeHref(todayFor(0, r.at), r.revision, id)}
                prefetch={false}
                aria-current={shown === String(r.revision) ? "true" : undefined}
                className="underline-offset-4 hover:underline aria-[current=true]:font-medium"
              >
                <Stamp at={r.at} />
                <span className="text-muted-foreground">
                  {" · "}
                  {r.libro ? "Libro" : [r.person, r.agent].filter(Boolean).join(", ") || "An agent"}
                  {r.imported_at ? ", imported" : ""}
                </span>
              </NavLink>
            </FactItem>
          );
        })}
      </FactList>
    </Fact>
  );
  const folder = (
    <Fact name="Folder">
      <NavLink href={folderHref(dir)} prefetch={false} className={link}>
        {dir || "Concepts"}
      </NavLink>
    </Fact>
  );
  if (read) {
    return (
      <Facts stacked>
        <Fact name="Version">
          {read.snapshot.revision}, from <LocalMoment at={read.snapshot.at} />
        </Fact>
        <Fact name="Change">
          {sentenceOf(read.who, read.summary)}
          {read.who.approver && ` Approved by ${read.who.approver}.`}
          {read.importedAt && ` Imported ${formatDate(read.importedAt)}.`}
        </Fact>
        <Fact name="Now">
          <NavLink href={conceptHref(id)} prefetch={false} className={link}>
            Current version
          </NavLink>
        </Fact>
        {folder}
        {versions}
      </Facts>
    );
  }
  return (
    <Facts stacked>
      {folder}
      {concept.tags.length > 0 && (
        <Fact name="Tags">
          <FactList>
            {concept.tags.map((tag) => (
              <FactItem key={tag} title={tag}>
                {tag}
              </FactItem>
            ))}
          </FactList>
        </Fact>
      )}
      {outbound.length > 0 && (
        <Fact name="Links to">
          <Linked
            items={outbound.map((nid) => ({ id: nid, title: titleOf(nid), ok: exists(nid) }))}
          />
        </Fact>
      )}
      {inbound.length > 0 && (
        <Fact name="Linked from">
          <Linked items={inbound.map((nid) => ({ id: nid, title: titleOf(nid), ok: true }))} />
        </Fact>
      )}
      {versions}
      {concept.stale_after && (
        <Fact name="Review by">
          {formatDate(concept.stale_after.slice(0, 10))}
          {concept.stale ? " (passed)" : ""}
        </Fact>
      )}
      {concept.stored_sources.length > 0 && (
        <Fact name="Sources">
          <FactList>
            {concept.stored_sources.map((s) => (
              <FactItem key={s.id} title={s.title}>
                <NavLink href={fileHref(s.id)} prefetch={false} className={link}>
                  {s.title}
                </NavLink>
              </FactItem>
            ))}
          </FactList>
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

/** Concepts named in a fact, one a row, each a link to it. */
function Linked({ items }: { items: { id: string; title: string; ok: boolean }[] }) {
  return (
    <FactList>
      {items.map((l) => (
        <FactItem key={l.id} title={l.ok ? l.title : `${l.id} (missing)`}>
          {l.ok ? <ConceptLink id={l.id}>{l.title}</ConceptLink> : `${l.id} (missing)`}
        </FactItem>
      ))}
    </FactList>
  );
}
