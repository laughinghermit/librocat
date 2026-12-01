import { type LibraryParams, libraryPage } from "@/components/library-screen";

export const metadata = { title: "Library | librocat" };

/**
 * The dashboard opens on its main screen, the Library: on Needs you while
 * something waits for the person, else on Concepts (library-screen.tsx);
 * `?tab=files` and `?tab=concepts` open those tabs.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<LibraryParams>;
}) {
  return libraryPage(await searchParams, true);
}
