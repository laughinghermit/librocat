import { redirect } from "next/navigation";
import { FolderPane, type FolderParams } from "@/components/folder-pane";
import { CONCEPTS, dirOf, folderHref, legacyHref, openHref } from "@/lib/explorer";

type Props = {
  params: Promise<{ id?: string[] }>;
  searchParams: Promise<FolderParams & Record<string, string | undefined>>;
};

export const metadata = { title: "Concepts | librocat" };

/**
 * `/dashboard/concepts` is Concepts' root folder. A concept has no page of
 * its own: it is read in the panel beside its list, so its address (`/dashboard/concepts/<id>`,
 * what a link, an email, `show` and Copy link carry) goes to its folder
 * with that row open (`?open=<id>`). Nothing is read to send it there.
 */
export default async function ConceptsPage({ params, searchParams }: Props) {
  const [{ id: segments }, sp] = await Promise.all([params, searchParams]);
  const id = (segments ?? []).map(decodeURIComponent).join("/");
  if (id) redirect(openHref(folderHref(dirOf(id)), id));
  // A link from before the explorer: `?shelf=`, `?q=`, `?tab=`.
  const old = legacyHref(CONCEPTS, sp);
  if (old) redirect(old);
  return <FolderPane path="" params={sp} />;
}
