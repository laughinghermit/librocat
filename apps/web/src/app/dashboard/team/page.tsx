import { redirect } from "next/navigation";

/** Team is a tab of Settings now: an old link, or an email's, lands there. */
export default function TeamPage() {
  redirect("/dashboard/settings/team");
}
