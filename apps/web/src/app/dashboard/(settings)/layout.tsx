import { PageBody, PageHeader } from "@/components/page-header";
import { SettingsNav } from "@/components/settings-nav";
import { selfHost } from "@/lib/self-host";

// Settings' four tabs (Library, Team, Billing, Account) share this frame:
// its title and tabs stay put, and only the tab's content changes. Their
// addresses are as before (the group adds no segment): /dashboard/billing
// is Checkout's return URL, and emails link /dashboard/account. The tab's
// notices, then its two-column sections (section.tsx), at the page's width.
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Settings" nav={<SettingsNav selfHost={selfHost} />} />
      <PageBody>{children}</PageBody>
    </>
  );
}
