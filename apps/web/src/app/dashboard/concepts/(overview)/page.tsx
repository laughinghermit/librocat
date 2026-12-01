import { redirect } from "next/navigation";
import { ConceptLibrary } from "@/components/concept-library";
import { REVIEW } from "@/lib/hrefs";
import type { LibraryFilters } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

export const metadata = { title: "Library | librocat" };

/**
 * The Library: the dashboard's main screen, at /dashboard and here (the
 * address its links and Settings' redirects have used), the same either way.
 */
export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<LibraryFilters & { error?: string; tab?: string; libro?: string }>;
}) {
  await requireSession();
  const { error, tab, libro, q, type, tag, shelf, after, sort } = await searchParams;
  // Needs you was this page's tab (the weekly email linked it): it's its own page now.
  if (tab === "review") {
    const keep = new URLSearchParams(
      Object.entries({ libro, sort }).filter((e): e is [string, string] => Boolean(e[1])),
    );
    redirect(`${REVIEW}${keep.size ? `?${keep}` : ""}`);
  }
  return (
    <ConceptLibrary
      filters={{ q, type, tag, shelf, after, sort }}
      error={error}
      tab={tab}
      libro={libro}
    />
  );
}
