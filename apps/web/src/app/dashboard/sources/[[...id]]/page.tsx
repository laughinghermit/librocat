import { redirect } from "next/navigation";
import { legacyHref } from "@/lib/explorer";
import { LIBRARY } from "@/lib/hrefs";

type Props = {
  params: Promise<{ id?: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

/**
 * An address from before the explorer (emails and old links still carry
 * it): it goes to the same thing's place now (lib/explorer.ts legacyHref).
 */
export default async function OldAddress({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  redirect(legacyHref(`/dashboard/sources${id?.length ? `/${id.join("/")}` : ""}`, sp) ?? LIBRARY);
}
