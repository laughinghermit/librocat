import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConceptMeta, ConceptView, conceptPage } from "@/components/concept-view";
import { CopyButton } from "@/components/copy-button";
import { ErrorAlert } from "@/components/error-alert";
import { type Crumb, FileHead, Pane } from "@/components/explorer-pane";
import { FolderPane, type FolderParams, STATUS_LABEL } from "@/components/folder-pane";
import { Badge } from "@/components/ui/badge";
import { ancestors, CONCEPTS, dirOf, folderHref, legacyHref, nameOf } from "@/lib/explorer";
import { conceptHref } from "@/lib/librocat";
import { siteOrigin } from "@/lib/site-origin";

type Props = {
  params: Promise<{ id?: string[] }>;
  searchParams: Promise<FolderParams & { rev?: string } & Record<string, string | undefined>>;
};

const idOf = (segments: string[] | undefined) => (segments ?? []).map(decodeURIComponent).join("/");

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ id }, { rev }] = await Promise.all([params, searchParams]);
  if (!id?.length) return { title: "Concepts | librocat" };
  const { data } = await conceptPage(idOf(id), rev);
  return { title: `${data?.concept?.title || "Concept"} | librocat` };
}

/**
 * `/dashboard/concepts` is Concepts' root folder (or its map); under it, a
 * concept's own address: the file alone in the pane, with the way back up
 * its folders over it. `?rev=N` shows what that version changed.
 */
export default async function ConceptsPage({ params, searchParams }: Props) {
  const [{ id: segments }, sp] = await Promise.all([params, searchParams]);
  const id = idOf(segments);
  if (!id) {
    // A link from before the explorer: `?shelf=`, `?q=`, `?tab=`.
    const old = legacyHref(CONCEPTS, sp);
    if (old) redirect(old);
    return <FolderPane path="" params={sp} />;
  }
  // An error is the backend failing; a null concept with no error does not exist.
  const { data, error } = await conceptPage(id, sp.rev);
  if (!error && !data?.concept) notFound();
  const concept = data?.concept ?? null;
  const dir = dirOf(id);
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
      actions={
        <CopyButton
          value={`${await siteOrigin()}${conceptHref(id)}`}
          text="Copy link"
          label="Link copied"
        />
      }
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
            meta={<ConceptMeta concept={concept} />}
          />
          <ConceptView id={id} page={data} />
        </>
      )}
    </Pane>
  );
}
