import { redirect } from "next/navigation";

/** Files are the Library's Files tab now: an old link lands there. */
export default async function SourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = new URLSearchParams(await searchParams);
  params.delete("before");
  params.set("tab", "files");
  redirect(`/dashboard?${params}`);
}
