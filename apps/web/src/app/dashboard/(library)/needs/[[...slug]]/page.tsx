import { NeedsPane } from "@/components/needs-pane";

export const metadata = { title: "Needs you | librocat" };

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ libro?: string; item?: string; show?: string }>;
};

/** Needs you (`/dashboard/needs`), one of its groups (`/approve`), one item with something to read before deciding (`/approve/<id>`), or a group with one row brought out (`/confirm?item=<id>`). */
export default async function NeedsPage({ params, searchParams }: Props) {
  const [{ slug }, { libro, item: row, show }] = await Promise.all([params, searchParams]);
  const [group, item, change] = (slug ?? []).map(decodeURIComponent);
  return (
    <NeedsPane slug={group} item={item} change={change} show={show} focus={row} libro={libro} />
  );
}
