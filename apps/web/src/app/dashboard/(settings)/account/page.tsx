import { AlertTriangle } from "lucide-react";
import { DeleteAccountControl } from "@/components/delete-account-control";
import { NameForm } from "@/components/name-form";
import { ProfilePicture } from "@/components/profile-picture";
import { ReportEmailSwitch } from "@/components/report-email-switch";
import { Notices, Sections, SettingRow, SettingRows, SettingsSection } from "@/components/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getLibraries, getMe, getReportEmail } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { selfHost } from "@/lib/self-host";
import { site } from "@/lib/site";

export const metadata = { title: "Account | librocat" };

/** Settings › Account (the user menu opens it too): your name, its email, and deleting it. */
export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireSession();
  const [{ error }, { data: me }, { data: email }, { data: libraries }] = await Promise.all([
    searchParams,
    getMe(),
    getReportEmail(),
    getLibraries(),
  ]);
  // Deleting the account ends the plans of the libraries they own, and says so.
  const paid = (libraries ?? []).some((l) => l.owner && l.plan !== "free");
  // Free gets Libro's email on the month's first Monday (convex/report.ts reportAll).
  const when =
    !selfHost && me?.workspace?.plan === "free" ? "Once a month, on Free" : "Every Monday";

  return (
    <>
      <Notices>
        {error === "delete" && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertDescription>
              Your account could not be deleted. Try again, or write to {site.contact}.
            </AlertDescription>
          </Alert>
        )}
        {error === "email" && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertDescription>
              The email setting couldn't be saved. Please try again.
            </AlertDescription>
          </Alert>
        )}
      </Notices>
      <Sections>
        {me && (
          <SettingsSection title="Profile">
            <SettingRows>
              <SettingRow stacked title="Name" description={`You sign in with ${me.email}.`}>
                <NameForm name={me.name} />
              </SettingRow>
              <SettingRow title="Picture" description="Your teammates see it beside your name.">
                <ProfilePicture email={me.email} name={me.name} picture={me.picture ?? null} />
              </SettingRow>
            </SettingRows>
          </SettingsSection>
        )}
        {me?.workspace && (
          <SettingsSection title="Email">
            <SettingRows>
              <SettingRow
                title="Libro's report"
                description={`${when}, for ${me.workspace.name}: what's new, and what needs you.`}
              >
                <ReportEmailSwitch enabled={email ?? false} />
              </SettingRow>
            </SettingRows>
          </SettingsSection>
        )}
        <SettingsSection title="Danger zone" description="This can't be undone.">
          <SettingRows>
            <SettingRow
              title="Delete your account"
              description="Your account and every library you own go, for good."
            >
              <DeleteAccountControl paid={paid} />
            </SettingRow>
          </SettingRows>
        </SettingsSection>
      </Sections>
    </>
  );
}
