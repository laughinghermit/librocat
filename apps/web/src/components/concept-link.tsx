import type { ReactNode } from "react";
import { NavLink } from "@/components/ui/nav-link";
import { conceptHref } from "@/lib/hrefs";
import { link } from "@/lib/utils";

/**
 * A concept named anywhere (in a concept's text, its links, a file's
 * page): a link, green like every link, that opens it alone in the
 * explorer's pane. Back returns.
 */
export function ConceptLink({ id, children }: { id: string; children: ReactNode }) {
  return (
    <NavLink href={conceptHref(id)} className={link} prefetch={false}>
      {children}
    </NavLink>
  );
}
