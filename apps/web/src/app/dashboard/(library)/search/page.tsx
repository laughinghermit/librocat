import { SearchPane } from "@/components/search-pane";

export const metadata = { title: "Search | librocat" };

/** What a search found: `/dashboard/search?q=`; `&ask=1` with Libro's answer. */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ask?: string }>;
}) {
  const { q, ask } = await searchParams;
  return <SearchPane q={(q ?? "").trim().slice(0, 300)} ask={ask === "1"} />;
}
