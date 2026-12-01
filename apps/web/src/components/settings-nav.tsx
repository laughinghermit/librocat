"use client";

import { usePathname } from "next/navigation";
import { ButtonLink } from "@/components/button-link";
import { settingsNav } from "@/lib/site";

/** Settings' three parts as plain links: the library, Billing, and your account. */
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
          >
            {t.label}
          </ButtonLink>
        );
      })}
    </nav>
  );
}
