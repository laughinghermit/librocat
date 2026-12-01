import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { SettingsNav } from "@/components/settings-nav";
import { selfHost } from "@/lib/self-host";

// Settings' four tabs (Library, Team, Billing, Account) share this frame:
// its title and tabs stay put, and only the tab's content changes. Their
// addresses are as before (the group adds no segment): /dashboard/billing
// is Checkout's return URL, and emails link /dashboard/account.
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <Screen wide>
      <PageHeader title="Settings" />
      <SettingsNav selfHost={selfHost} />
      {children}
    </Screen>
  );
}
