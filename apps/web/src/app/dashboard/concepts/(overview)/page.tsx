import { type LibraryParams, libraryPage } from "@/components/library-screen";

export const metadata = { title: "Library | librocat" };

/** The Library at `/dashboard/concepts`: its Concepts tab, always (an old link's `?tab=files` opens Files). */
export default async function ConceptsPage({
  searchParams,
}: {
  searchParams: Promise<LibraryParams>;
}) {
  return libraryPage(await searchParams, false);
}
