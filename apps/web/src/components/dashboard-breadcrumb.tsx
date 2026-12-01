"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { FILES, LIBRARY, REVIEW } from "@/lib/hrefs";

/**
 * The way back to the Library's tab a page comes from: a file's page to
 * Files, a change request's to Needs you. Elsewhere the page's own heading
 * (and the Library's tabs) say where you are, so nothing shows.
 */
export function DashboardBreadcrumb() {
  const pathname = usePathname();
  const tab = pathname.startsWith("/dashboard/sources/")
    ? { href: FILES, label: "Files" }
    : pathname.startsWith("/dashboard/libro/")
      ? { href: REVIEW, label: "Needs you" }
      : null;
  if (!tab) return null;
  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink render={<Link href={LIBRARY} prefetch={false} />}>Library</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink render={<Link href={tab.href} prefetch={false} />}>
            {tab.label}
          </BreadcrumbLink>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
