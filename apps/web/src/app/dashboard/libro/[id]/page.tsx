import { lineDiff } from "@librocat/core/line-diff";
import { AlertTriangle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { approveChange, rejectChange, withdrawChange } from "@/app/dashboard/libro/actions";
import type { Back } from "@/components/back-link";
import { ConceptLink } from "@/components/concept-link";
import { DiffLines } from "@/components/diff-lines";
import { ErrorAlert } from "@/components/error-alert";
import { LocalDate } from "@/components/local-date";
import { PageBody, PageHeader } from "@/components/page-header";
import { KIND } from "@/components/review-shelf";
import { Fact, Facts, Notices, Section, Sections } from "@/components/section";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Who } from "@/components/who";
import { agentMark } from "@/lib/agent-policy";
import { REVIEW } from "@/lib/hrefs";
import { type ChangeView, getChange, whoWrote } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ libro?: string }>;
};

// The page and its tab title share one call per request.
const viewOnce = cache((id: string) => getChange(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data } = await viewOnce(decodeURIComponent((await params).id));
  return { title: `${data ? `${KIND[data.kind]}: ${data.title}` : "Change"} | librocat` };
}

/** Where a change request goes back to: Needs you, where it waited. */
const BACK: Back = { tab: "needs", label: "Needs you", href: REVIEW };

/** How a request stands, in a word. */
const STANDING: Record<ChangeView["status"], string> = {
  waiting: "Waiting",
  approved: "Approved",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

/**
 * One change request (convex/changes.ts): who asked and through which
 * agent, each changed field, and the body's lines removed and added. An
 * Admin approves it, or rejects it with a reason its agent reads; the
 * person who asked may withdraw it. Plain sections, like the other
 * screens.
 */
export default async function ChangePage({ params, searchParams }: Props) {
  await requireSession();
  const [{ id }, { libro }] = await Promise.all([params, searchParams]);
  const { data: c, error } = await viewOnce(decodeURIComponent(id));
  if (error) {
    return (
      <>
        <PageHeader back={BACK} title="Change" />
        <ErrorAlert>{error}</ErrorAlert>
      </>
    );
  }
  if (!c) notFound();
  const decided = c.status !== "waiting";
  // A change of a request of several: the page decides the whole request.
  const target = c.request?.id ?? c.id;
  const diff = c.body ? lineDiff(c.body.before ?? "", c.body.after) : null;

  return (
    <>
      <PageHeader
        back={BACK}
        title={`${KIND[c.kind]}: ${c.title}`}
        badges={<Badge variant="outline">{STANDING[c.status]}</Badge>}
        description={
          <>
            <Who>{whoWrote(c.person, c.agent)}</Who> asked <LocalDate at={c.at} />.
          </>
        }
      />
      <PageBody>
        <Notices>
          {libro === "decision" && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertDescription>
                That didn't go through. {c.conflict ?? "Please try again."}
              </AlertDescription>
            </Alert>
          )}
          {c.conflict && libro !== "decision" && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertDescription>{c.conflict}</AlertDescription>
            </Alert>
          )}
        </Notices>

        <Sections>
          <Section
            title="Request"
            description={
              <span className="font-mono break-all">
                {c.kind !== "add" && c.exists ? (
                  <ConceptLink id={c.subject}>{c.subject}</ConceptLink>
                ) : (
                  c.subject
                )}
              </span>
            }
            note={
              <>
                {c.request && (
                  <>
                    Part of "{c.request.title}" ({c.request.changes}{" "}
                    {c.request.changes === 1 ? "change" : "changes"} waiting, decided together).
                    {c.request.message && <> {c.request.message}</>}{" "}
                  </>
                )}
                {c.reason}
                {decided && c.decidedAt && (
                  <>
                    {" "}
                    {STANDING[c.status]}
                    {c.decidedBy && c.status !== "withdrawn" && (
                      <>
                        {" "}
                        by <Who>{c.decidedBy}</Who>
                      </>
                    )}{" "}
                    <LocalDate at={c.decidedAt} />.
                  </>
                )}
                {c.note && <> Reason: {c.note}</>}
              </>
            }
          >
            {/* One decision: the reason a rejection carries, then the buttons side by side. */}
            {!decided && (
              <form className="flex max-w-reading flex-col gap-inner">
                {c.canDecide ? (
                  <Field>
                    <FieldLabel htmlFor="note">
                      Reason, if you reject (optional, the agent reads it)
                    </FieldLabel>
                    <Textarea
                      id="note"
                      name="note"
                      maxLength={1000}
                      rows={2}
                      {...agentMark("form.field")}
                    />
                  </Field>
                ) : (
                  <p className="text-sm text-muted-foreground">Waiting for an admin.</p>
                )}
                {(c.canDecide || c.canWithdraw) && (
                  <div className="flex flex-wrap gap-2">
                    {c.canDecide && !c.conflict && (
                      <SubmitButton
                        formAction={approveChange.bind(null, target)}
                        {...agentMark("change.approve")}
                      >
                        Approve
                      </SubmitButton>
                    )}
                    {c.canDecide && (
                      <SubmitButton
                        variant="outline"
                        formAction={rejectChange.bind(null, target)}
                        {...agentMark("change.reject")}
                      >
                        Reject
                      </SubmitButton>
                    )}
                    {c.canWithdraw && (
                      <SubmitButton
                        variant="outline"
                        formAction={withdrawChange.bind(null, target)}
                        {...agentMark("change.withdraw")}
                      >
                        Withdraw
                      </SubmitButton>
                    )}
                  </div>
                )}
              </form>
            )}
          </Section>

          {/* Each changed field, now → after, as a version's changes read in History. */}
          {c.fields.length > 0 && (
            <Section title="Fields" description={decided ? "What it asked for." : undefined}>
              <Facts>
                {c.fields.map((f) => (
                  <Fact key={f.field} name={f.field}>
                    {!decided && (
                      <>
                        <span className="text-muted-foreground">{f.before || "None"}</span>
                        {" → "}
                      </>
                    )}
                    {f.after || "None"}
                  </Fact>
                ))}
              </Facts>
            </Section>
          )}

          {diff && (
            <Section
              title="Body"
              description={
                c.body?.before === null
                  ? "The body it asked for."
                  : "Lines removed are marked −, lines added +."
              }
            >
              {diff.length === 0 ? (
                <p className="text-sm text-muted-foreground">No body.</p>
              ) : (
                <DiffLines lines={diff} />
              )}
            </Section>
          )}
        </Sections>
      </PageBody>
    </>
  );
}
