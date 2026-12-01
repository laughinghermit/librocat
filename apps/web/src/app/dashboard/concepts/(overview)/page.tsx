import { redirect } from "next/navigation";
import { ConceptLibrary } from "@/components/concept-library";
import { REVIEW } from "@/lib/hrefs";
import type { LibraryFilters } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

export const metadata = { title: "Library | librocat" };

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<
    LibraryFilters & { error?: string; page?: string; tab?: string; libro?: string }
  >;
}) {
  await requireSession();
  const { error, page, tab, libro, q, type, tag, shelf, after, sort } = await searchParams;
  // Needs you was this page's tab (the weekly email linked it): it's its own screen now.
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
      page={page}
      tab={tab}
      libro={libro}
    />
  );
}
