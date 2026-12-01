"use client";

import { usePathname } from "next/navigation";
import { TabLink } from "@/components/tab-link";
import { settingsNav } from "@/lib/site";

/** Settings' four tabs as plain links (the library, Team, Billing, your account), each showing a thin bar while its page comes. */
export function SettingsNav({ selfHost = false }: { selfHost?: boolean }) {
  const pathname = usePathname();
  const links = selfHost ? settingsNav.filter((t) => t.href !== "/dashboard/billing") : settingsNav;
  return (
    <nav aria-label="Settings" className="-mx-2 flex flex-wrap">
      {links.map((t) => (
        <TabLink key={t.href} href={t.href} current={pathname === t.href}>
          {t.label}
        </TabLink>
      ))}
    </nav>
  );
}
