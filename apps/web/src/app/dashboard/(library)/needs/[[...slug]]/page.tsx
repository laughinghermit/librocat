import { redirect } from "next/navigation";
import { NeedsPane } from "@/components/needs-pane";
import { partHref } from "@/lib/explorer";

export const metadata = { title: "Needs you | librocat" };

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ libro?: string; item?: string }>;
};

/** Needs you (`/dashboard/needs`), one of its groups (`/approve`), one item with something to read before deciding (`/approve/<id>`), or a group with one row brought out (`/confirm?item=<id>`). */
export default async function NeedsPage({ params, searchParams }: Props) {
  const [{ slug }, { libro, item: row }] = await Promise.all([params, searchParams]);
  const [group, item, change] = (slug ?? []).map(decodeURIComponent);
  // A change once had a page of its own: it's a section of its request's page now.
  if (group === "approve" && item && change) redirect(partHref(item, change));
  return <NeedsPane slug={group} item={item} focus={row} libro={libro} />;
}
