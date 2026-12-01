import { AlertTriangle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { approveChange, rejectChange, withdrawChange } from "@/app/dashboard/libro/actions";
import { ButtonLink } from "@/components/button-link";
import { ConceptLink } from "@/components/concept-link";
import { ErrorAlert } from "@/components/error-alert";
import { LocalDate } from "@/components/local-date";
import { PageHeader } from "@/components/page-header";
import { KIND } from "@/components/review-shelf";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
 * person who asked may withdraw it. Plain on purpose: the dashboard's
 * screens are rebuilt later.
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
      <div className="flex flex-col gap-6">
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

        <Card>
          <CardHeader>
            <CardTitle>
              {c.kind !== "add" && c.exists ? (
                <ConceptLink id={c.subject}>{c.subject}</ConceptLink>
              ) : (
                <span className="font-mono">{c.subject}</span>
              )}{" "}
              <Badge variant={decided ? "outline" : "secondary"}>{STANDING[c.status]}</Badge>
            </CardTitle>
            <CardDescription>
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
            </CardDescription>
          </CardHeader>
          {!decided && (
            <CardContent className="flex flex-col gap-4">
              {c.canDecide ? (
                <>
                  {!c.conflict && (
                    <form action={approveChange.bind(null, c.id)}>
                      <SubmitButton size="sm">Approve</SubmitButton>
                    </form>
                  )}
                  <form action={rejectChange.bind(null, c.id)} className="flex flex-col gap-2">
                    <Field>
                      <FieldLabel htmlFor="note">Reason (optional, the agent reads it)</FieldLabel>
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
            </CardContent>
          )}
        </Card>

        {c.fields.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Fields</CardTitle>
            </CardHeader>
            <CardContent>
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
            </CardContent>
          </Card>
        )}

        {diff && (
          <Card>
            <CardHeader>
              <CardTitle>Body</CardTitle>
              <CardDescription>
                {c.body?.before === null
                  ? "The body it asked for."
                  : "Lines removed are marked −, lines added +."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {diff.length === 0 ? (
                <p className="text-sm text-muted-foreground">No body.</p>
              ) : (
                <pre className="overflow-x-auto font-mono text-sm whitespace-pre-wrap">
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
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
