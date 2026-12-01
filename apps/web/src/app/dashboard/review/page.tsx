import { LibraryScreen } from "@/components/library-screen";
import { requireSession } from "@/lib/require-session";

export const metadata = { title: "Needs you | librocat" };

/**
 * Needs you, the Library's first tab: what waits for a person, in one
 * list. Agents' change requests (each opens its own page, with its diff,
 * to approve or reject), Libro's review shelf (possible duplicates,
 * concepts past their review date, ones ready to retire), and what agents
 * couldn't find this week. The Library's one counted call, which brings
 * its other tabs too (library-screen.tsx).
 */
export default async function NeedsYouPage({
  searchParams,
}: {
  searchParams: Promise<{ libro?: string; sort?: string }>;
}) {
  await requireSession();
  const { libro, sort } = await searchParams;
  return <LibraryScreen filters={{ sort }} tab="needs" decision={libro} />;
}
