import { AlertTriangle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { approveChange, rejectChange, withdrawChange } from "@/app/dashboard/libro/actions";
import { ButtonLink } from "@/components/button-link";
import { ConceptLink } from "@/components/concept-link";
import { ErrorAlert } from "@/components/error-alert";
import { LocalDate } from "@/components/local-date";
import { PageBody, PageHeader } from "@/components/page-header";
import { KIND } from "@/components/review-shelf";
import { Notices, Section, Sections } from "@/components/section";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { REVIEW } from "@/lib/hrefs";
import { type ChangeView, getChange, whoWrote } from "@/lib/librocat";
import { lineDiff } from "@/lib/line-diff";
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
        <PageHeader title="Change" />
        <ErrorAlert>{error}</ErrorAlert>
      </>
    );
  }
  if (!c) notFound();
  const decided = c.status !== "waiting";
  const diff = c.body ? lineDiff(c.body.before ?? "", c.body.after) : null;

  return (
    <>
      <PageHeader
        title={`${KIND[c.kind]}: ${c.title}`}
        description={
          <>
            {whoWrote(c.person, c.agent)} asked <LocalDate at={c.at} />.
          </>
        }
      >
        <ButtonLink href={REVIEW} variant="outline" prefetch={false}>
          Needs you
        </ButtonLink>
      </PageHeader>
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
            title={
              <>
                {c.kind !== "add" && c.exists ? (
                  <ConceptLink id={c.subject}>{c.subject}</ConceptLink>
                ) : (
                  <span className="font-mono">{c.subject}</span>
                )}{" "}
                <Badge variant="outline">{STANDING[c.status]}</Badge>
              </>
            }
            note={
              <>
                {c.reason}
                {decided && c.decidedAt && (
                  <>
                    {" "}
                    {STANDING[c.status]}
                    {c.decidedBy && c.status !== "withdrawn" ? ` by ${c.decidedBy}` : ""}{" "}
                    <LocalDate at={c.decidedAt} />.
                  </>
                )}
                {c.note && <> Reason: {c.note}</>}
              </>
            }
          >
            {!decided && (
              <div className="flex max-w-reading flex-col gap-inner">
                {c.canDecide ? (
                  <>
                    {!c.conflict && (
                      <form action={approveChange.bind(null, c.id)}>
                        <SubmitButton size="sm">Approve</SubmitButton>
                      </form>
                    )}
                    <form action={rejectChange.bind(null, c.id)} className="flex flex-col gap-2">
                      <Field>
                        <FieldLabel htmlFor="note">
                          Reason (optional, the agent reads it)
                        </FieldLabel>
                        <Textarea id="note" name="note" maxLength={1000} rows={2} />
                      </Field>
                      <div>
                        <SubmitButton size="sm" variant="outline">
                          Reject
                        </SubmitButton>
                      </div>
                    </form>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">Waiting for an admin.</p>
                )}
                {c.canWithdraw && (
                  <form action={withdrawChange.bind(null, c.id)}>
                    <SubmitButton size="sm" variant="outline">
                      Withdraw
                    </SubmitButton>
                  </form>
                )}
              </div>
            )}
          </Section>

          {c.fields.length > 0 && (
            <Section title="Fields">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Field</TableHead>
                    {!decided && <TableHead>Now</TableHead>}
                    <TableHead>{decided ? "Asked for" : "After"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {c.fields.map((f) => (
                    <TableRow key={f.field}>
                      <TableCell className="align-top font-medium">{f.field}</TableCell>
                      {!decided && (
                        <TableCell className="align-top whitespace-normal text-muted-foreground">
                          {f.before || "None"}
                        </TableCell>
                      )}
                      <TableCell className="align-top whitespace-normal">
                        {f.after || "None"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
                <pre className="overflow-x-auto rounded-lg border p-4 font-mono text-sm whitespace-pre-wrap">
                  {diff.map((l, i) => (
                    <div
                      // biome-ignore lint/suspicious/noArrayIndexKey: a diff's lines have no ids
                      key={i}
                      className={
                        l.op === "add"
                          ? "bg-primary/10"
                          : l.op === "remove"
                            ? "bg-destructive/10 text-muted-foreground line-through"
                            : undefined
                      }
                    >
                      {l.op === "add" ? "+ " : l.op === "remove" ? "− " : "  "}
                      {l.text}
                    </div>
                  ))}
                </pre>
              )}
            </Section>
          )}
        </Sections>
      </PageBody>
    </>
  );
}
