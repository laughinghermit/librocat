import { SearchPane } from "@/components/search-pane";
import { tzOf } from "@/lib/explorer";

export const metadata = { title: "Search | librocat" };

/** What a search found: `/dashboard/search?q=`; `&ask=1` with Libro's answer (`&tz=`: where the asker's day begins). */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ask?: string; tz?: string; open?: string }>;
}) {
  const { q, ask, tz, open } = await searchParams;
  // `tz`: the viewer's minutes behind UTC (Date#getTimezoneOffset); Ask takes minutes east.
  return (
    <SearchPane
      q={(q ?? "").trim().slice(0, 300)}
      ask={ask === "1"}
      offset={-tzOf(tz)}
      open={open}
    />
  );
}
