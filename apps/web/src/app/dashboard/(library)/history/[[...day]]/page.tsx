import { notFound } from "next/navigation";
import { ConceptMeta, ConceptView, conceptPage } from "@/components/concept-view";
import { ErrorAlert } from "@/components/error-alert";
import { FileHead, Pane } from "@/components/explorer-pane";
import { HistoryPane } from "@/components/history-pane";
import { dayLabel, HISTORY, historyHref, todayFor, tzOf } from "@/lib/explorer";

export const metadata = { title: "History | librocat" };

type Props = {
  params: Promise<{ day?: string[] }>;
  searchParams: Promise<{ tz?: string; after?: string; from?: string }>;
};

/**
 * History (`/dashboard/history`), one day of it (`/2026-12-01`), or one
 * change of that day (`/2026-12-01/<revision>/<concept id>`): the concept as
 * that version left it, under History's own way back. `?tz=` is the
 * viewer's minutes behind UTC.
 */
export default async function HistoryPage({ params, searchParams }: Props) {
  const [{ day }, sp] = await Promise.all([params, searchParams]);
  const named = day?.[0] && /^\d{4}-\d{2}-\d{2}$/.test(day[0]) ? day[0] : undefined;
  const tz = tzOf(sp.tz);
  const [, rev, ...rest] = (day ?? []).map(decodeURIComponent);
  if (named && rev && rest.length > 0) {
    if (!/^\d+$/.test(rev)) notFound();
    const id = rest.join("/");
    const { data, error } = await conceptPage(id, rev);
    if (!error && !data?.concept) notFound();
    const concept = data?.concept ?? null;
    return (
      <Pane
        file
        crumbs={[
          { label: "History", href: HISTORY },
          { label: dayLabel(named, todayFor(tz)), href: historyHref(named, tz) },
          { label: concept?.title || id },
        ]}
      >
        {!data || !concept ? (
          <div className="pt-4">
            <ErrorAlert>{error ?? "This change couldn't be read."}</ErrorAlert>
          </div>
        ) : (
          <>
            <FileHead title={concept.title || id} meta={<ConceptMeta concept={concept} />} />
            <ConceptView id={id} page={data} />
          </>
        )}
      </Pane>
    );
  }
  return <HistoryPane day={named} tz={tzOf(sp.tz)} params={sp} />;
}
