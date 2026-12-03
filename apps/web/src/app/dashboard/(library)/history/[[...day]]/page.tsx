import { notFound, redirect } from "next/navigation";
import { ConceptFacts, ConceptView, conceptPage } from "@/components/concept-view";
import { ErrorAlert } from "@/components/error-alert";
import { FileHead, Pane } from "@/components/explorer-pane";
import { HistoryPane } from "@/components/history-pane";
import { tzOf } from "@/lib/explorer";
import { isDay, nearestPeriod, spanCrumbs, spanOf, weekOf } from "@/lib/history-periods";
import { spanHref } from "@/lib/tree-nodes";

export const metadata = { title: "History | librocat" };

type Props = {
  params: Promise<{ day?: string[] }>;
  searchParams: Promise<{
    tz?: string;
    day?: string;
    from?: string;
    to?: string;
    after?: string;
    at?: string;
  }>;
};

/**
 * History (`/dashboard/history`), its periods as folders: History's years,
 * a year's months, a month's weeks, a week's days, and a day's changes
 * (`?from=2026-12-01&to=2026-12-06`; the old `?day=2026-12-01` and
 * `/2026-12-01` go to that day, and a run of days that is no period to the
 * smallest that holds it), or one
 * change (`/2026-12-01/<revision>/<concept id>`): the concept's document
 * as that version left it, under History's way down to its day, with that
 * version's facts and the way to the current one in the side bar. `?tz=` is
 * the viewer's minutes behind UTC.
 */
export default async function HistoryPage({ params, searchParams }: Props) {
  const [{ day }, sp] = await Promise.all([params, searchParams]);
  const named = isDay(day?.[0]) ? day?.[0] : undefined;
  const tz = tzOf(sp.tz);
  const [, rev, ...rest] = (day ?? []).map(decodeURIComponent);
  if (named && rev && rest.length > 0) {
    if (!/^\d+$/.test(rev)) notFound();
    const id = rest.join("/");
    const { data, error } = await conceptPage(id, rev);
    if (!error && !data?.concept) notFound();
    const concept = data?.concept ?? null;
    const way = spanCrumbs({ from: named, to: named });
    return (
      <Pane
        file
        here={
          concept
            ? {
                // Its day is marked under its week, month and year.
                value: `day:${named}`,
                parent: `week:${weekOf(named).start}`,
              }
            : undefined
        }
        facts={data && concept ? <ConceptFacts id={id} page={data} tz={tz} /> : undefined}
        crumbs={[
          ...way.map((c) => ({ label: c.label, href: spanHref(c.span, tz) })),
          { label: concept?.title || id },
        ]}
      >
        {!data || !concept ? (
          <div className="pt-4">
            <ErrorAlert>{error ?? "This change couldn't be read."}</ErrorAlert>
          </div>
        ) : (
          <>
            <FileHead title={concept.title || id} gist={concept.description || undefined} />
            <ConceptView id={id} page={data} tz={tz} />
          </>
        )}
      </Pane>
    );
  }
  // A day was a folder once, and `?day=` its filter: both are that day's span now.
  const old = named ?? (isDay(sp.day) ? sp.day : undefined);
  if (old) redirect(spanHref({ from: old, to: old }, tz));
  // A run of days that is no period shows the smallest period that holds it, at its address.
  const asked = spanOf(sp.from, sp.to);
  const period = nearestPeriod(asked);
  if (asked && period !== asked) redirect(spanHref(period, tz));
  return <HistoryPane span={period} tz={tz} params={sp} />;
}
