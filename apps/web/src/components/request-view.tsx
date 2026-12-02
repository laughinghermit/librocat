import { AlertTriangle } from "lucide-react";
import { revertChange } from "@/app/dashboard/libro/actions";
import { ConceptBody } from "@/components/concept-body";
import { DecisionBar } from "@/components/decision-bar";
import { DiffLines } from "@/components/diff-lines";
import { DoneToast } from "@/components/done-toast";
import { ErrorAlert } from "@/components/error-alert";
import { ListRows } from "@/components/explorer-list";
import { type Crumb, FileHead, Pane, PaneLine } from "@/components/explorer-pane";
import { LocalDate } from "@/components/local-date";
import { Fact, Facts } from "@/components/section";
import { SubmitButton } from "@/components/submit-button";
import { TabLink } from "@/components/tab-link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ChangeLetter, Grid, GridLink } from "@/components/ui/grid";
import { Who } from "@/components/who";
import { agentMark } from "@/lib/agent-policy";
import { changeMark, dirOf, folderHref, needsHref, partHref } from "@/lib/explorer";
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

type Change = ChangeRequest["changes"][number];

/** Why the viewer has no decision to make on an open request: one line. */
function reasonOf(r: ChangeRequest): string | undefined {
  const open =
    r.state === "waiting" || r.state === "changes_requested" || r.state === "out_of_date";
  if (!open) return undefined;
  if (r.state === "changes_requested") return "Sent back: its agent is changing it.";
  if (r.can_withdraw) return "You asked for this one.";
  return r.editor_approvals
    ? "Admins and Editors approve changes here."
    : "Admins approve changes here.";
}

/** The request's one decision, returning to `back`. */
function Decide({ r, back }: { r: ChangeRequest; back: string }) {
  return (
    <DecisionBar
      id={r.id}
      count={r.changes.length}
      back={back}
      reason={reasonOf(r)}
      can={{
        approve: r.can_approve,
        sendBack: r.can_send_back,
        reject: r.can_reject,
        withdraw: r.can_withdraw,
      }}
    />
  );
}

/**
 * One change, read: its fields from → to, then its text as proposed, or
 * what it changes (the lines removed and added, with the words that
 * changed). `base` is the page's own address, for the switch between them.
 */
export function ChangeBody({
  c,
  proposed,
  base,
}: {
  c: Change;
  /** Show the text as it would read, not the diff. */
  proposed: boolean;
  base: string;
}) {
  const sep = base.includes("?") ? "&" : "?";
  const text = c.body?.after ?? "";
  return (
    <div className="flex flex-col gap-4">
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
      {c.body && c.kind !== "delete" && (
        <nav aria-label="Show" className="flex gap-1">
          <TabLink
            href={`${base}${sep}show=proposed`}
            current={proposed}
            variant="pill"
            size="sm"
            control="library.view"
          >
            Proposed
          </TabLink>
          <TabLink
            href={`${base}${sep}show=changes`}
            current={!proposed}
            variant="pill"
            size="sm"
            control="library.view"
          >
            Changes
          </TabLink>
        </nav>
      )}
      {c.body &&
        (c.body.diff.length === 0 ? (
          <p className="text-sm text-muted-foreground">No body.</p>
        ) : proposed && c.kind !== "delete" && text.trim() ? (
          <ConceptBody id={c.new_id ?? c.concept.id} body={text} />
        ) : (
          <DiffLines lines={c.body.diff} context={3} />
        ))}
    </div>
  );
}

/** Whether a change opens to its text as proposed: a new concept does; `show` says otherwise. */
const proposedFirst = (c: Change, show: string | undefined) =>
  show === "proposed" || (show !== "changes" && c.kind === "add");

/**
 * A change request in the pane (convex/changes.ts request), as an editor's
 * source control shows a commit. A request of several is a folder: who
 * asked and how it stands, its message, its changed files as rows (each
 * marked M, A or D), and its one decision. One of its files (`change`)
 * opens alone: that file's fields and text, proposed or as a diff, with
 * the same decision under it. A request of one is both at once. The
 * decision's note shows only when Send back or Reject is chosen; who can't
 * decide reads why instead. Revert, once approved.
 */
export async function RequestView({
  id,
  change,
  show,
  libro,
  crumbs,
}: {
  id: string;
  /** One of its changes, alone. */
  change?: string;
  /** `proposed` or `changes`: how a change's text shows. */
  show?: string;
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
  const several = r.changes.length > 1;
  const one = several ? (r.changes.find((c) => c.id === change) ?? null) : (r.changes[0] ?? null);
  const page = needsHref("approve", r.id);
  const here = several && one ? partHref(r.id, one.id) : page;
  const mark = one ? changeMark(one.kind) : undefined;
  const standing = (
    <>
      {mark && <ChangeLetter mark={mark} />}
      <Badge variant="outline">{STANDING[r.state] ?? r.state}</Badge>
      {r.can_withdraw && <Badge variant="outline">Yours</Badge>}
    </>
  );
  const asked = (
    <>
      <Who>{whoWrote(r.requester.name, r.requester.client)}</Who> asked <LocalDate at={r.created} />
      .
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
  );
  return (
    <Pane
      file
      crumbs={
        several && one
          ? [...crumbs, { label: r.title, href: page }, { label: one.concept.title }]
          : [...crumbs, { label: r.title }]
      }
      here={
        several && !one ? { value: `needs/approve/${r.id}`, parent: "needs/approve" } : undefined
      }
    >
      <DoneToast
        messages={{
          reverted: "Reverted",
          asked: "Your revert waits for approval",
          approve: "Approved",
          send_back: "Sent back to its agent",
          reject: "Rejected",
          withdraw: "Withdrawn",
        }}
      />
      <FileHead
        title={several && one ? one.concept.title : r.title}
        badges={standing}
        meta={
          several && one ? (
            <>
              {KIND[one.kind]}, in “{r.title}”. {asked}
            </>
          ) : (
            asked
          )
        }
      />
      <div className="flex flex-col gap-6 pb-6">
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
        {!(several && one) && r.message && <p className="text-sm">{r.message}</p>}
        {several && one?.reason && <p className="text-sm">{one.reason}</p>}
        {r.note && (
          <p className="text-sm text-muted-foreground">
            {r.state === "changes_requested" ? "Sent back: " : "Reason: "}
            {r.note}
          </p>
        )}
        {several && !one && (
          <Grid aria-label="Changed files">
            <ListRows
              head={[{ label: "Name" }, { label: "Where", kind: "where" }]}
              rows={r.changes.map((c) => {
                const m = changeMark(c.kind);
                const dir = dirOf(c.new_id ?? c.concept.id);
                return {
                  key: c.id,
                  href: partHref(r.id, c.id),
                  id: c.concept.id,
                  icon: "change" as const,
                  name: c.concept.title,
                  label: `${c.concept.title}, ${KIND[c.kind]}`,
                  badge: m ? <ChangeLetter mark={m} /> : undefined,
                  cells: [
                    dir ? (
                      <GridLink key="dir" href={folderHref(dir)}>
                        {dir}
                      </GridLink>
                    ) : (
                      ""
                    ),
                  ],
                };
              })}
            />
          </Grid>
        )}
        {one && <ChangeBody c={one} proposed={proposedFirst(one, show)} base={here} />}
        <Decide r={r} back={here} />
        {r.can_revert && (
          <form action={revertChange.bind(null, r.id)}>
            <SubmitButton variant="outline" {...agentMark("change.revert")}>
              Revert
            </SubmitButton>
          </form>
        )}
        {r.state === "approved" && !r.can_revert && r.revert_refused && (
          <p className="text-sm text-muted-foreground">{r.revert_refused}</p>
        )}
      </div>
    </Pane>
  );
}

/**
 * On a concept's own page, the change that waits on it: its text as
 * proposed (or what it changes), and the same decision, role permitting.
 * One query more, made only when Proposed is chosen.
 */
export async function ProposedChange({
  id,
  request,
  show,
  back,
}: {
  /** The concept. */
  id: string;
  request: string;
  show?: string;
  /** The concept's page, on Proposed. */
  back: string;
}) {
  const { data: r, error } = await getRequest(request);
  const c = r?.changes.find((x) => x.concept.id === id) ?? null;
  if (!r || !c) return <ErrorAlert>{error ?? "This change isn't waiting any more."}</ErrorAlert>;
  return (
    <div className="flex flex-col gap-6 pb-6">
      <p className="text-sm text-muted-foreground">
        <Who>{whoWrote(r.requester.name, r.requester.client)}</Who> asked{" "}
        <LocalDate at={r.created} />
        {r.message ? `: ${r.message}` : "."}
      </p>
      <ChangeBody c={c} proposed={show !== "changes"} base={back} />
      <Decide r={r} back={back} />
    </div>
  );
}
