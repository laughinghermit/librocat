import { redirect } from "next/navigation";
import { DoneToast } from "@/components/done-toast";
import { FolderPane } from "@/components/folder-pane";
import { NeedsPane } from "@/components/needs-pane";
import { legacyHref, needsYou } from "@/lib/explorer";
import { getTree } from "@/lib/librocat";

export const metadata = { title: "Library | librocat" };

/** What a Settings action did, from `?done=` (they land here). */
const DONE = {
  emptied: "The library is empty",
  removed: "The library is deleted",
  left: "You left the library",
};

/**
 * The dashboard opens on the Library: Needs you while something waits for
 * the person to decide, else Concepts. A link from before the explorer (`?tab=`,
 * `?shelf=`, `?q=`) goes to what it named.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const old = legacyHref("/dashboard", sp);
  if (old) redirect(old);
  // The layout's own read, shared within the request.
  const { data: tree } = await getTree();
  // What needs the person is what they decide: the tree's count says it (lib/explorer.ts).
  const waits = tree ? needsYou(tree) > 0 : false;
  return (
    <>
      <DoneToast messages={DONE} />
      {waits ? <NeedsPane landing libro={sp.libro} /> : <FolderPane path="" params={{}} />}
    </>
  );
}
