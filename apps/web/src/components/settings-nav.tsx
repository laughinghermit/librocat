"use client";

import { usePathname } from "next/navigation";
import { ButtonLink } from "@/components/button-link";
import { LinkPending } from "@/components/link-pending";
import { settingsNav } from "@/lib/site";

/** Settings' four tabs as plain links (the library, Team, Billing, your account), each showing a thin bar while its page comes. */
export function SettingsNav({ selfHost = false }: { selfHost?: boolean }) {
  const pathname = usePathname();
  const links = selfHost ? settingsNav.filter((t) => t.href !== "/dashboard/billing") : settingsNav;
  return (
    <nav aria-label="Settings" className="-mt-2 mb-6 flex flex-wrap gap-1">
      {links.map((t) => {
        const here = pathname === t.href;
        return (
          <ButtonLink
            key={t.href}
            href={t.href}
            prefetch={false}
            size="sm"
            variant={here ? "secondary" : "ghost"}
            aria-current={here ? "page" : undefined}
            className="relative"
          >
            {t.label}
            <LinkPending />
          </ButtonLink>
        );
      })}
    </nav>
  );
}
