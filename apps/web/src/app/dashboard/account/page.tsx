import { AlertTriangle } from "lucide-react";
import { DeleteAccountControl } from "@/components/delete-account-control";
import { NameForm } from "@/components/name-form";
import { PageHeader } from "@/components/page-header";
import { ReportEmailSwitch } from "@/components/report-email-switch";
import { Section, Sections } from "@/components/section";
import { SettingsNav } from "@/components/settings-nav";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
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
      <PageHeader title="Settings" />
      <SettingsNav selfHost={selfHost} />
      <div className="flex flex-col gap-6">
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
        <Sections>
          {me && (
            <Section
              title="Name"
              description={`What your teammates see, on Team and next to your agents. You sign in with ${me.email}.`}
            >
              <NameForm name={me.name} />
            </Section>
          )}
          {me?.workspace && (
            <Section title="Email" description={`What librocat sends to ${me.email}.`}>
              <ItemGroup>
                <Item size="sm">
                  <ItemContent>
                    <ItemTitle>Libro's report</ItemTitle>
                    <ItemDescription>
                      {when}, for {me.workspace.name}: what's new, and what needs you.
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <ReportEmailSwitch enabled={email ?? false} />
                  </ItemActions>
                </Item>
              </ItemGroup>
            </Section>
          )}
          <Section title="Danger zone" description="This can't be undone.">
            <ItemGroup>
              <Item size="sm">
                <ItemContent>
                  <ItemTitle>Delete your account</ItemTitle>
                  <ItemDescription>
                    Your account and every library you own go, for good.
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <DeleteAccountControl paid={paid} />
                </ItemActions>
              </Item>
            </ItemGroup>
          </Section>
        </Sections>
      </div>
    </>
  );
}
