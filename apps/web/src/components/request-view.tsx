import { AlertTriangle } from "lucide-react";
import { decideChange, revertChange } from "@/app/dashboard/libro/actions";
import { ConceptLink } from "@/components/concept-link";
import { DiffLines } from "@/components/diff-lines";
import { DoneToast } from "@/components/done-toast";
import { ErrorAlert } from "@/components/error-alert";
import { type Crumb, FileHead, Pane, PaneLine } from "@/components/explorer-pane";
import { LocalDate } from "@/components/local-date";
import { Fact, Facts } from "@/components/section";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Who } from "@/components/who";
import { agentMark } from "@/lib/agent-policy";
import { type ChangeRequest, getRequest, whoWrote } from "@/lib/librocat";

const KIND = { add: "New concept", edit: "Edit", delete: "Deletion" } as const;

/** How a request stands, on its badge. */
const STANDING: Record<ChangeRequest["state"], string> = {
  waiting: "Waiting",
  changes_requested: "Sent back",
  out_of_date: "Out of date",
  approved: "Approved",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

/** A value in a field's before or after, in plain words. */
const said = (v: unknown) =>
  v === null || v === undefined || v === ""
    ? "None"
    : Array.isArray(v)
      ? v.join(", ") || "None"
      : typeof v === "object"
        ? JSON.stringify(v)
        : String(v);

/**
 * A change request alone in the pane (convex/changes.ts request): who
 * asked and how it stands, then each change it holds, before and after
 * (its fields, and its body's lines with the words that changed), and what
 * the viewer may do: Approve, Send back (with what to change), Reject,
 * Withdraw their own, or Revert once approved. A request of several is
 * decided together.
 */
export async function RequestView({
  id,
  libro,
  crumbs,
}: {
  id: string;
  libro?: string;
  crumbs: Crumb[];
}) {
  const { data: r, error } = await getRequest(id);
  if (!r) {
    return (
      <Pane crumbs={[...crumbs, { label: "Change request" }]}>
        {error ? (
          <div className="pt-4">
            <ErrorAlert>{error}</ErrorAlert>
          </div>
        ) : (
          <PaneLine>This change request isn't here any more.</PaneLine>
        )}
      </Pane>
    );
  }
  const conflict = r.changes.find((c) => c.conflict)?.conflict ?? null;
  const decide = r.can_approve || r.can_reject || r.can_send_back;
  const open =
    r.state === "waiting" || r.state === "changes_requested" || r.state === "out_of_date";
  return (
    <Pane file crumbs={[...crumbs, { label: r.title }]}>
      <DoneToast messages={{ reverted: "Reverted", asked: "Your revert waits for approval" }} />
      <FileHead
        title={r.title}
        badges={<Badge variant="outline">{STANDING[r.state] ?? r.state}</Badge>}
        meta={
          <>
            <Who>{whoWrote(r.requester.name, r.requester.client)}</Who> asked{" "}
            <LocalDate at={r.created} />.
            {r.decided && (
              <>
                {" "}
                {STANDING[r.state]}
                {r.decided_by && r.state !== "withdrawn" && (
                  <>
                    {" "}
                    by <Who>{r.decided_by}</Who>
                  </>
                )}{" "}
                <LocalDate at={r.decided} />.
              </>
            )}
          </>
        }
      />
      <div className="flex max-w-reading flex-col gap-6 pb-6">
        {(libro || conflict) && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertDescription>
              {libro === "note"
                ? "Say what to change before sending it back."
                : libro === "revert"
                  ? `That couldn't be reverted. ${r.revert_refused ?? "Please try again."}`
                  : libro
                    ? `That didn't go through. ${conflict ?? "Please try again."}`
                    : conflict}
            </AlertDescription>
          </Alert>
        )}
        {r.message && <p className="text-sm">{r.message}</p>}
        {r.note && (
          <p className="text-sm text-muted-foreground">
            {r.state === "changes_requested" ? "Sent back: " : "Reason: "}
            {r.note}
          </p>
        )}
        {decide ? (
          // One decision: what the agent reads, then the buttons side by side.
          <form className="flex flex-col gap-inner">
            <Field>
              <FieldLabel htmlFor="note">
                A note for its agent: what to change to send it back, or why you reject (optional)
              </FieldLabel>
              <Textarea
                id="note"
                name="note"
                maxLength={1000}
                rows={2}
                {...agentMark("form.field")}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              {r.can_approve && (
                <SubmitButton
                  formAction={decideChange.bind(null, r.id, "approve", true)}
                  {...agentMark("change.approve")}
                >
                  {r.changes.length > 1 ? `Approve ${r.changes.length} changes` : "Approve"}
                </SubmitButton>
              )}
              {r.can_send_back && (
                <SubmitButton
                  variant="outline"
                  formAction={decideChange.bind(null, r.id, "send_back", true)}
                  {...agentMark("change.send-back")}
                >
                  Send back
                </SubmitButton>
              )}
              {r.can_reject && (
                <SubmitButton
                  variant="outline"
                  formAction={decideChange.bind(null, r.id, "reject", true)}
                  {...agentMark("change.reject")}
                >
                  Reject
                </SubmitButton>
              )}
            </div>
          </form>
        ) : (
          open &&
          !r.can_withdraw && (
            <p className="text-sm text-muted-foreground">
              {r.editor_approvals
                ? "An Admin or an Editor approves this."
                : "An Admin approves this."}
            </p>
          )
        )}
        {(r.can_withdraw || r.can_revert) && (
          <div className="flex flex-wrap gap-2">
            {r.can_withdraw && (
              <form action={decideChange.bind(null, r.id, "withdraw", true)}>
                <SubmitButton variant="outline" {...agentMark("change.withdraw")}>
                  Withdraw
                </SubmitButton>
              </form>
            )}
            {r.can_revert && (
              <form action={revertChange.bind(null, r.id)}>
                <SubmitButton variant="outline" {...agentMark("change.revert")}>
                  Revert
                </SubmitButton>
              </form>
            )}
          </div>
        )}
        {r.state === "approved" && !r.can_revert && r.revert_refused && (
          <p className="text-sm text-muted-foreground">{r.revert_refused}</p>
        )}
        {r.changes.map((c) => (
          <section key={c.id} className="flex flex-col gap-3 border-t pt-6">
            <h2 className="type-heading">
              {KIND[c.kind]}:{" "}
              {c.concept.exists ? (
                <ConceptLink id={c.concept.id}>{c.concept.title}</ConceptLink>
              ) : (
                c.concept.title
              )}
            </h2>
            {r.changes.length > 1 && c.reason && (
              <p className="text-sm text-muted-foreground">{c.reason}</p>
            )}
            {c.fields.length > 0 && (
              <Facts>
                {c.fields.map((f) => (
                  <Fact key={f.field} name={f.field}>
                    <span className="text-muted-foreground">{said(f.before)}</span>
                    {" → "}
                    {said(f.after)}
                  </Fact>
                ))}
              </Facts>
            )}
            {c.body &&
              (c.body.diff.length === 0 ? (
                <p className="text-sm text-muted-foreground">No body.</p>
              ) : (
                <DiffLines lines={c.body.diff} context={3} />
              ))}
          </section>
        ))}
      </div>
    </Pane>
  );
}
