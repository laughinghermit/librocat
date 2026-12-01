import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/button-link";
import { ErrorAlert } from "@/components/error-alert";
import { PageHeader } from "@/components/page-header";
import { changeHref, KIND } from "@/components/review-shelf";
import { RowDate } from "@/components/row-date";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { getWaitingChanges } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { link } from "@/lib/utils";

export const metadata = { title: "Changes | librocat" };

/**
 * The change requests waiting for an Admin (convex/changes.ts), oldest
 * first: each opens its own page, where it's read and decided.
 */
export default async function ChangesPage() {
  await requireSession();
  const { data, error } = await getWaitingChanges();
  return (
    <>
      <PageHeader
        title="Changes"
        description="What agents asked to add, change, or delete, waiting for an admin."
      >
        <ButtonLink href="/dashboard/concepts?tab=review" variant="outline" prefetch={false}>
          Needs you
        </ButtonLink>
      </PageHeader>
      {error ? (
        <ErrorAlert>{error}</ErrorAlert>
      ) : !data || data.length === 0 ? (
        <Card>
          <CardContent>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CheckCircle2 />
                </EmptyMedia>
                <EmptyTitle>No changes waiting.</EmptyTitle>
                <EmptyDescription>
                  With Approve changes on (Settings), agents' writes wait here for an admin.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <ItemGroup>
          {data.map((c) => (
            <Item key={c.id} variant="outline" size="sm">
              <ItemContent className="min-w-0">
                <ItemTitle className="max-w-full">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link href={changeHref(c.id)} className={link} prefetch={false}>
                      {KIND[c.kind]}: {c.subject}
                    </Link>
                    <RowDate label="Asked" at={c.at} />
                  </span>
                </ItemTitle>
                <ItemDescription>
                  {c.reason}
                  {c.client ? ` From ${c.client}.` : ""}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <ButtonLink href={changeHref(c.id)} size="sm" variant="outline" prefetch={false}>
                  Review
                </ButtonLink>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
    </>
  );
}
