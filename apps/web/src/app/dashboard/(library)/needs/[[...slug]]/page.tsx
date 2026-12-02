import { NeedsPane } from "@/components/needs-pane";

export const metadata = { title: "Needs you | librocat" };

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ libro?: string }>;
};

/** Needs you (`/dashboard/needs`), one of its groups (`/approve`), or one item to decide (`/approve/<id>`). */
export default async function NeedsPage({ params, searchParams }: Props) {
  const [{ slug }, { libro }] = await Promise.all([params, searchParams]);
  const [group, item] = (slug ?? []).map(decodeURIComponent);
  return <NeedsPane slug={group} item={item} libro={libro} />;
}
