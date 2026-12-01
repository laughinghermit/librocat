import { AlertTriangle } from "lucide-react";
import { ErrorAlert } from "@/components/error-alert";
import { NeedsYou } from "@/components/library-status";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { REVIEW } from "@/lib/hrefs";
import { getMe, getOverview } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

export const metadata = { title: "Needs you | librocat" };

/** What failed, from `?libro=` (dashboard/libro/actions.ts). */
const LIBRO_ERRORS: Record<string, string> = {
  decision: "That decision couldn't be saved. Please try again.",
  date: "Pick a review date after today.",
};

/**
 * Needs you: what waits for a person, in one list. Agents' change requests
 * (each opens its own page, with its diff, to approve or reject), Libro's
 * review shelf (possible duplicates, concepts past their review date, ones
 * ready to retire), and what agents couldn't find this week. One counted
 * call (convex/dashboard.ts overview).
 */
export default async function NeedsYouPage({
  searchParams,
}: {
  searchParams: Promise<{ libro?: string; sort?: string }>;
}) {
  await requireSession();
  const [{ libro, sort }, { data, error }, { data: me }] = await Promise.all([
    searchParams,
    getOverview(),
    getMe(),
  ]);
  const ws = me?.workspace;
  const admin = ws?.admin ?? false;
  const reader = ws?.role === "reader";
  const approvals = ws?.approvals ?? false;

  return (
    <>
      <PageHeader title="Needs you" />
      <div className="flex flex-col gap-4">
        {/* A Reader's word on what they can do is the Library's, said once there. */}
        {libro && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertDescription>
              {LIBRO_ERRORS[libro] ?? "Something went wrong. Please try again."}
            </AlertDescription>
          </Alert>
        )}
        {error ? (
          <ErrorAlert>{error}</ErrorAlert>
        ) : (
          data && (
            <NeedsYou
              review={data}
              back={REVIEW}
              readOnly={reader}
              admin={admin}
              approvals={approvals}
              oldest={sort === "oldest"}
            />
          )
        )}
      </div>
    </>
  );
}
