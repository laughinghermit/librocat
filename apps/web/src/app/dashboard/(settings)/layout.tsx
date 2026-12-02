import { PageBody } from "@/components/page-header";

// Settings' four sections (Library, Team, Billing, Account) share this
// frame. Their nav is the side bar's (explorer.tsx SettingsSide) and the
// pane's header row names the section ("Settings › Team"), so the page has
// no title or tabs of its own: it starts with the section's own parts
// (section.tsx SettingsSection: a heading over its rows), at a work page's
// width on the lists' left edge (explorer.tsx). Their addresses are as
// before (the group adds no segment): /dashboard/billing is Checkout's
// return URL, and emails link /dashboard/account.
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pt-4">
      <PageBody>{children}</PageBody>
    </div>
  );
}
