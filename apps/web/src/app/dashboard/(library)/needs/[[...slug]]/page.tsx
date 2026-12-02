import { redirect } from "next/navigation";
import { NeedsPane } from "@/components/needs-pane";
import { NEEDS, needsHref, partHref } from "@/lib/explorer";

export const metadata = { title: "Needs you | librocat" };

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ libro?: string; item?: string; kind?: string }>;
};

/**
 * Needs you (`/dashboard/needs`), one list: `?kind=` narrows it to one kind
 * (approve, merges, confirm, retire, agent), `?item=<id>` brings a row
 * out. A change request or a merge, with something to read before
 * deciding, has its page (`/approve/<id>`, `/merges/<id>`). A kind was a
 * folder once: `/dashboard/needs/<kind>` goes to the list narrowed to it.
 */
export default async function NeedsPage({ params, searchParams }: Props) {
  const [{ slug }, { libro, item: row, kind }] = await Promise.all([params, searchParams]);
  const [group, item, change] = (slug ?? []).map(decodeURIComponent);
  // A change once had a page of its own: it's a section of its request's page now.
  if (group === "approve" && item && change) redirect(partHref(item, change));
  if (group && !item) {
    redirect(row ? `${NEEDS}?item=${encodeURIComponent(row)}` : needsHref(group));
  }
  return <NeedsPane slug={group ?? kind} item={item} focus={row} libro={libro} />;
}
