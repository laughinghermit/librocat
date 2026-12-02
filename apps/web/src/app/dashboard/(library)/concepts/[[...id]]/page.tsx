import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConceptFacts, ConceptMeta, ConceptView, conceptPage } from "@/components/concept-view";
import { CopyButton } from "@/components/copy-button";
import { ErrorAlert } from "@/components/error-alert";
import { type Crumb, FileHead, Pane } from "@/components/explorer-pane";
import { FolderPane, type FolderParams, STATUS_LABEL } from "@/components/folder-pane";
import { ProposedSwitch } from "@/components/proposed-switch";
import { RequestChange } from "@/components/request-change";
import { Badge } from "@/components/ui/badge";
import {
  ancestors,
  CONCEPTS,
  dirOf,
  folderHref,
  legacyHref,
  nameOf,
  partHref,
} from "@/lib/explorer";
import { conceptHref, getTree } from "@/lib/librocat";
import { siteOrigin } from "@/lib/site-origin";

type Props = {
  params: Promise<{ id?: string[] }>;
  searchParams: Promise<FolderParams & Record<string, string | undefined>>;
};

const idOf = (segments: string[] | undefined) => (segments ?? []).map(decodeURIComponent).join("/");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!id?.length) return { title: "Concepts | librocat" };
  const { data } = await conceptPage(idOf(id));
  return { title: `${data?.concept?.title || "Concept"} | librocat` };
}

/**
 * `/dashboard/concepts` is Concepts' root folder; under it, a concept's own
 * address: the document alone in the pane, between the tree and its facts
 * (docs/design.md, "The explorer"): the way back up its folders in the
 * header row, its title, one quiet line, the change that waits (Current |
 * Proposed, decided here) and its text in a centred reading column; what
 * it's filed as and tied to in the right side bar. One counted call (the
 * concept's page read); no list is read, the tree holds its folder.
 */
export default async function ConceptsPage({ params, searchParams }: Props) {
  const [{ id: segments }, sp] = await Promise.all([params, searchParams]);
  const id = idOf(segments);
  if (!id) {
    // A row once opened beside its list (`?open=<id>`): the concept's own address.
    if (sp.open) redirect(conceptHref(sp.open));
    // A link from before the explorer: `?shelf=`, `?q=`, `?tab=`.
    const old = legacyHref(CONCEPTS, sp);
    if (old) redirect(old);
    return <FolderPane path="" params={sp} />;
  }
  // An error is the backend failing; a null concept with no error does not exist.
  const { data, error } = await conceptPage(id);
  if (!error && !data?.concept) notFound();
  const concept = data?.concept ?? null;
  // Editors and Admins may leave a note for agents; a Reader reads.
  const role = (await getTree()).data?.role;
  const canAsk = role !== undefined && role !== "reader";
  const dir = dirOf(id);
  // A change request waiting on it: the page can show the concept as proposed, and decide it.
  const waits = data?.proposals.find(
    (p) => p.route === "person" && (p.kind === "edit" || p.kind === "delete"),
  );
  const change = waits && "request" in waits && waits.request ? waits.request : null;
  const crumbs: Crumb[] = [
    { label: "Concepts", href: CONCEPTS },
    ...[...ancestors(dir), ...(dir ? [dir] : [])].map((p) => ({
      label: nameOf(p),
      href: folderHref(p),
    })),
    { label: concept?.title || id },
  ];
  return (
    <Pane
      file
      crumbs={crumbs}
      // Its name, so the tree lists it even past its folder's first files.
      here={
        concept
          ? {
              value: `concept:${id}`,
              parent: dir ? `concepts/${dir}` : "concepts",
              name: concept.title || id,
            }
          : undefined
      }
      actions={
        <>
          {canAsk && concept && <RequestChange target={{ id }} />}
          <CopyButton
            value={`${await siteOrigin()}${conceptHref(id)}`}
            text="Copy link"
            label="Link copied"
          />
        </>
      }
      facts={data && concept ? <ConceptFacts id={id} page={data} /> : undefined}
    >
      {!data || !concept ? (
        <div className="pt-4">
          <ErrorAlert>{error ?? "This concept couldn't be read."}</ErrorAlert>
        </div>
      ) : (
        <>
          <FileHead
            title={concept.title || id}
            badges={
              STATUS_LABEL[concept.status] ? (
                <Badge variant="outline">{STATUS_LABEL[concept.status]}</Badge>
              ) : undefined
            }
            gist={concept.description || undefined}
            meta={<ConceptMeta concept={concept} />}
          />
          {change ? (
            <ProposedSwitch id={id} request={change} part={partHref(change, waits?.id ?? change)}>
              <ConceptView id={id} page={data} />
            </ProposedSwitch>
          ) : (
            <ConceptView id={id} page={data} />
          )}
        </>
      )}
    </Pane>
  );
}
