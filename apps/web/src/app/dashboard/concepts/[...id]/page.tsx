import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Back } from "@/components/back-link";
import { ConceptMeta, ConceptView, conceptPage, STATUS_LABEL } from "@/components/concept-view";
import { CopyButton } from "@/components/copy-button";
import { PageBody, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { CONCEPTS, HISTORY } from "@/lib/hrefs";
import { conceptHref, type LibraryFilters } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { siteOrigin } from "@/lib/site-origin";

type Props = {
  params: Promise<{ id: string[] }>;
  searchParams: Promise<
    LibraryFilters & { rev?: string; libro?: string; tab?: string; back?: string }
  >;
};

const idOf = (segments: string[]) => segments.map(decodeURIComponent).join("/");

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ id }, { rev }] = await Promise.all([params, searchParams]);
  const { data } = await conceptPage(idOf(id), rev);
  return { title: `${data?.concept?.title || "Concept"} | librocat` };
}

/**
 * A concept's own page, a detail page as a file's and a change request's
 * are: its way back (to Concepts as the list was left, its filters kept in
 * the address; or to History, `back=history`, for a version opened there),
 * its title, one meta line (when it changed and who wrote it) and Copy link,
 * then the concept. In the list a row opens in
 * place instead; this is its address, for a link, a refresh, or a version.
 */
export default async function ConceptPage({ params, searchParams }: Props) {
  await requireSession();
  const [
    { id: segments },
    { rev, libro, back: from, q, kind, type, tag, shelf, after, from: page, sort },
  ] = await Promise.all([params, searchParams]);
  const id = idOf(segments);
  // An error is the backend failing (the view says so); a null concept with no error does not exist.
  const { data, error } = await conceptPage(id, rev);
  if (!error && !data?.concept) notFound();
  const kept = new URLSearchParams(
    Object.entries({
      q,
      kind,
      type,
      tag,
      shelf,
      sort,
      ...(after ? { after, from: page } : {}),
    }).filter((e): e is [string, string] => Boolean(e[1])),
  );
  const back: Back =
    from === "history"
      ? { tab: "history", label: "History", href: HISTORY }
      : { tab: "concepts", label: "Concepts", href: `${CONCEPTS}${kept.size ? `?${kept}` : ""}` };
  const concept = data?.concept ?? null;
  return (
    <>
      <PageHeader
        back={back}
        title={concept?.title || id}
        badges={
          concept && STATUS_LABEL[concept.status] ? (
            <Badge variant="outline">{STATUS_LABEL[concept.status]}</Badge>
          ) : undefined
        }
        description={concept ? <ConceptMeta concept={concept} /> : undefined}
      >
        <CopyButton
          value={`${await siteOrigin()}${conceptHref(id)}`}
          text="Copy link"
          label="Link copied"
          size="default"
        />
      </PageHeader>
      <PageBody>
        <ConceptView id={id} rev={rev} libro={libro} page />
      </PageBody>
    </>
  );
}
