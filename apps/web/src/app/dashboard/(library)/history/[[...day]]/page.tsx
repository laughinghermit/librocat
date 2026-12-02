import { HistoryPane } from "@/components/history-pane";
import { tzOf } from "@/lib/explorer";

export const metadata = { title: "History | librocat" };

type Props = {
  params: Promise<{ day?: string[] }>;
  searchParams: Promise<{ tz?: string; after?: string; from?: string }>;
};

/** History (`/dashboard/history`), or one day of it (`/2026-12-01`); `?tz=` is the viewer's minutes behind UTC. */
export default async function HistoryPage({ params, searchParams }: Props) {
  const [{ day }, sp] = await Promise.all([params, searchParams]);
  const named = day?.[0] && /^\d{4}-\d{2}-\d{2}$/.test(day[0]) ? day[0] : undefined;
  return <HistoryPane day={named} tz={tzOf(sp.tz)} params={sp} />;
}
