import { redirect } from "next/navigation";

/** The change requests waiting are in Needs you: an old link lands there. */
export default function ChangesPage() {
  redirect("/dashboard/review");
}
