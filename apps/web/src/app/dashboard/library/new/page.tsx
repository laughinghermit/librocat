import { NewLibraryForm, NewPaidLibraryForm } from "@/components/library-controls";
import { Sections, SettingsSection } from "@/components/section";
import { getLibraries } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { selfHost } from "@/lib/self-host";
import { FREE_LIBRARIES, TEAM_LIBRARIES } from "@/lib/site";

export const metadata = { title: "New library | librocat" };

export default async function NewLibraryPage() {
  await requireSession();
  const { data: libraries } = await getLibraries();
  // A new library starts on Free, and a person owns at most FREE_LIBRARIES
  // of those (convex/workspaces.ts create): past that, one of theirs needs a
  // plan first, so say so before the form instead of after it.
  const owned = (libraries ?? []).filter((l) => l.owner);
  // On a Team with room, it comes under the Team instead (convex/teamCover.ts).
  const team = owned.filter((l) => l.plan === "team").length;
  const covered = !selfHost && team > 0 && team < TEAM_LIBRARIES;
  const full =
    !selfHost && !covered && owned.filter((l) => l.plan === "free").length >= FREE_LIBRARIES;
  // What a library is, under the heading (the header row names the page).
  const what = selfHost
    ? "A separate library, with its own concepts, people, and address."
    : "A separate library, with its own concepts, people, address, and plan.";
  return (
    <Sections>
      {full ? (
        <SettingsSection
          title="This one comes with a plan"
          description={what}
          note="Free covers one library per person, and you have it. Name the new one, pick its plan, and pay in Stripe's Checkout."
        >
          <div className="max-w-md">
            <NewPaidLibraryForm />
          </div>
        </SettingsSection>
      ) : (
        <SettingsSection
          title={covered ? "On your Team plan" : "New library"}
          description={what}
          note={
            covered
              ? "It comes under your Team, on its bill, and shares its seats and limits."
              : undefined
          }
        >
          <div className="max-w-md">
            <NewLibraryForm />
          </div>
        </SettingsSection>
      )}
    </Sections>
  );
}
