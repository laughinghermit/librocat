import { redirect } from "next/navigation";

/** Settings had this address: an old link (an email's, an agent's) lands there, with what it carried. */
export default async function OldSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = new URLSearchParams(await searchParams);
  redirect(`/dashboard/settings${params.size ? `?${params}` : ""}`);
}
