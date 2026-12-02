import { AlertTriangle } from "lucide-react";
import { revertChange } from "@/app/dashboard/libro/actions";
import { ChangeText } from "@/components/change-text";
import { ConceptBody } from "@/components/concept-body";
import { DecisionBar } from "@/components/decision-bar";
import { DiffLines, DiffSplit } from "@/components/diff-lines";
import { DoneToast } from "@/components/done-toast";
import { ErrorAlert } from "@/components/error-alert";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { LocalDate } from "@/components/local-date";
import { RequestFocus } from "@/components/request-focus";
import { Fact, Facts } from "@/components/section";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ChangeLetter, GridLink } from "@/components/ui/grid";
import { Who } from "@/components/who";
import { agentMark } from "@/lib/agent-policy";
import { changeMark, dirOf, folderHref, needsHref } from "@/lib/explorer";
import { type ChangeRequest, conceptHref, getRequest, whoWrote } from "@/lib/librocat";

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

/** A new concept's facts that read as one quiet line: its type, its description, its tags. */
const META = ["Type", "Description", "Tags"];

/**
 * One change, read in one narrow column (a concept's panel, on Proposed;
 * the request's own page shows ChangeBlock). A new concept shows as it will read:
 * one quiet line (type, description, tags), then its text. An edit shows
 * the fields it changes, before → after, then its text as a diff, with
 * Proposed a press away (`first` says which shows first). A deletion is
 * one line and a link to the concept.
 */
function ChangeContent({ c, first = "changes" }: { c: Change; first?: "changes" | "proposed" }) {
  const id = c.new_id ?? c.concept.id;
  const text = c.body?.after ?? "";
  if (c.kind === "delete") {
    return (
      <p className="text-sm text-muted-foreground">
        Deletes{" "}
        {c.concept.exists ? (
          <GridLink href={conceptHref(c.concept.id)}>{c.concept.title}</GridLink>
        ) : (
          c.concept.title
        )}
        .
      </p>
    );
  }
  if (c.kind === "add") {
    const meta = META.map((name) => c.fields.find((f) => f.field === name)?.after)
      .filter((v) => v !== null && v !== undefined && v !== "")
      .map(said);
    // Its title is the section's own heading.
    const rest = c.fields.filter(
      (f) => f.field !== "Title" && !META.includes(f.field) && said(f.after) !== "None",
    );
    return (
      <div className="flex max-w-diff flex-col gap-4">
        {meta.length > 0 && <p className="text-sm text-muted-foreground">{meta.join(" · ")}</p>}
        {rest.length > 0 && (
          <Facts>
            {rest.map((f) => (
              <Fact key={f.field} name={f.field}>
                {said(f.after)}
              </Fact>
            ))}
          </Facts>
        )}
        {text.trim() ? (
          <ConceptBody id={id} body={text} />
        ) : (
          <p className="text-sm text-muted-foreground">No body.</p>
        )}
      </div>
    );
  }
  return (
    <div className="flex max-w-diff flex-col gap-4">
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
        (c.body.diff.length === 0 || !text.trim() ? (
          c.body.diff.length === 0 ? (
            <p className="text-sm text-muted-foreground">No body.</p>
          ) : (
            <DiffLines lines={c.body.diff} context={3} />
          )
        ) : (
          <ChangeText
            first={first}
            changes={<DiffLines lines={c.body.diff} context={3} />}
            proposed={<ConceptBody id={id} body={text} />}
          />
        ))}
    </div>
  );
}

/** A block's top bar: what each of its two columns holds (from `xl` up, where it has two). */
function Columns({ left, right }: { left: string; right: string }) {
  return (
    <div className="grid grid-cols-2 border-b bg-muted/40 text-xs font-medium text-muted-foreground max-xl:hidden">
      <span className="px-4 py-2">{left}</span>
      <span className="border-l px-4 py-2">{right}</span>
    </div>
  );
}

/**
 * One change on the request's page, a block the content's whole width, two
 * equal columns from `xl` up (a pull request's split view). An edit: its
 * fields as rows (label, current, proposed), then its text side by side,
 * Current and Proposed, a changed line opposite its replacement; below
 * `xl`, the same diff in one column. A new concept: its text as it will
 * read, and beside it what it will be filed as. A retirement: the text
 * that goes, and why. Long lines wrap in their column.
 */
function ChangeBlock({ c, why }: { c: Change; why?: string }) {
  const id = c.new_id ?? c.concept.id;
  const text = c.body?.after ?? "";
  const block = "overflow-hidden rounded-xl text-sm ring-1 ring-foreground/10";
  const two = "grid xl:grid-cols-2";
  if (c.kind === "delete") {
    const was = c.body?.before ?? "";
    return (
      <div data-slot="change-block" className={block}>
        <Columns left="Current" right="Proposed" />
        <div className={two}>
          <div className="min-w-0 p-4">
            {was.trim() ? (
              <div className="max-w-measure">
                <ConceptBody id={c.concept.id} body={was} />
              </div>
            ) : (
              <p className="text-muted-foreground">
                {c.concept.exists ? (
                  <GridLink href={conceptHref(c.concept.id)}>{c.concept.title}</GridLink>
                ) : (
                  c.concept.title
                )}
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1 bg-destructive/10 p-4 max-xl:border-t xl:border-l">
            <p className="font-medium">Will be retired</p>
            {why && <p className="text-muted-foreground">{why}</p>}
          </div>
        </div>
      </div>
    );
  }
  if (c.kind === "add") {
    // Its title is the section's own heading.
    const facts = c.fields.filter((f) => f.field !== "Title" && said(f.after) !== "None");
    const dir = dirOf(id);
    return (
      <div data-slot="change-block" className={block}>
        <Columns left="Proposed" right="Filed as" />
        <div className={two}>
          <div className="min-w-0 p-4">
            {text.trim() ? (
              <div className="max-w-measure">
                <ConceptBody id={id} body={text} />
              </div>
            ) : (
              <p className="text-muted-foreground">No body.</p>
            )}
          </div>
          <div className="min-w-0 p-4 max-xl:border-t xl:border-l">
            <Facts>
              <Fact name="Folder">{dir || "Concepts"}</Fact>
              {facts.map((f) => (
                <Fact key={f.field} name={f.field}>
                  {said(f.after)}
                </Fact>
              ))}
            </Facts>
          </div>
        </div>
      </div>
    );
  }
  const diff = c.body?.diff ?? [];
  return (
    <div data-slot="change-block" className={block}>
      <Columns left="Current" right="Proposed" />
      {c.fields.map((f) => (
        <div key={f.field} className={`${two} border-b`}>
          <div className="flex min-w-0 gap-3 px-4 py-2">
            <span className="w-28 shrink-0 text-muted-foreground">{f.field}</span>
            <span className="min-w-0 break-words text-muted-foreground">{said(f.before)}</span>
          </div>
          <div className="flex min-w-0 gap-3 px-4 py-2 max-xl:pt-0 xl:border-l">
            <span
              aria-hidden="true"
              className="w-28 shrink-0 text-right text-muted-foreground xl:hidden"
            >
              →
            </span>
            <span className="min-w-0 break-words">{said(f.after)}</span>
          </div>
        </div>
      ))}
      {c.body &&
        (diff.length === 0 ? (
          <p className="p-4 text-muted-foreground">No body.</p>
        ) : (
          <>
            <div className="max-xl:hidden">
              <DiffSplit lines={diff} context={3} />
            </div>
            <div className="xl:hidden">
              <DiffLines lines={diff} context={3} bare />
            </div>
          </>
        ))}
    </div>
  );
}

/**
 * A change request in the pane (convex/changes.ts request), one page as a
 * pull request's "Files changed": its title, how it stands, who asked and
 * when, its message; its one decision, kept at the top of the pane while
 * the page scrolls; then every change in order, each a section named for
 * its file (its letter, M, A or D, its title, its folder) over what it
 * does, a block of two columns from `xl` up (ChangeBlock). The page runs to the pane's width, on the lists' edge: diffs need
 * the room. `#<change id>` goes to that section (request-focus.tsx). The
 * decision's note shows only when Send back or Reject is chosen; who can't
 * decide reads why instead. Revert, once approved.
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
  const several = r.changes.length > 1;
  const only = several ? null : (r.changes[0] ?? null);
  const page = needsHref("approve", r.id);
  // A request of one is named for its file: what it does is its letter.
  const title = only ? only.concept.title : r.title;
  return (
    <Pane file wide crumbs={[...crumbs, { label: title }]}>
      <RequestFocus request={r.id} several={several} changes={r.changes.map((c) => c.id)} />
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
      {/* Its name and who asked at the left, its one decision at the right end of the same
          line from `lg` up, kept at the top while the page scrolls; below `lg` the decision
          is a row of its own under them, and it alone stays. */}
      <div className="max-lg:contents lg:sticky lg:top-0 lg:z-10 lg:flex lg:items-start lg:justify-between lg:gap-6 lg:border-b lg:bg-background lg:pt-4 lg:pb-3">
        <header className="flex min-w-0 flex-col gap-1 max-lg:pt-4">
          <h1 className="type-subtitle flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0 break-words">{title}</span>
            <span className="inline-flex gap-2 font-sans tracking-normal">
              <Badge variant="outline">{STANDING[r.state] ?? r.state}</Badge>
              {r.can_withdraw && <Badge variant="outline">Yours</Badge>}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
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
          </p>
          {r.message && <p className="max-w-measure pt-1 text-sm">{r.message}</p>}
          {r.note && (
            <p className="max-w-measure text-sm text-muted-foreground">
              {r.state === "changes_requested" ? "Sent back: " : "Reason: "}
              {r.note}
            </p>
          )}
        </header>
        <div className="flex flex-col gap-2 empty:hidden max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:border-b max-lg:bg-background max-lg:py-3 max-md:top-12 lg:shrink-0 lg:items-end">
          <Decide r={r} back={page} />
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
      </div>
      {(libro || conflict) && (
        <div className="pt-4">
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
        </div>
      )}
      <div className="flex flex-col pb-6">
        {r.changes.map((c) => {
          const mark = changeMark(c.kind);
          const at = c.new_id ?? c.concept.id;
          const dir = dirOf(at);
          const linked = c.kind !== "add" && c.concept.exists;
          return (
            <section
              key={c.id}
              id={c.id}
              aria-label={`${c.concept.title}, ${KIND[c.kind]}`}
              className="-mx-2 flex scroll-mt-20 flex-col gap-3 px-2 py-5 transition-colors duration-500 data-focused:bg-muted/70 [&+&]:border-t"
            >
              <h2 className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                {mark && <ChangeLetter mark={mark} />}
                {linked ? (
                  <GridLink href={conceptHref(c.concept.id)}>
                    <span className="font-medium text-foreground">{c.concept.title}</span>
                  </GridLink>
                ) : (
                  <span className="font-medium">{c.concept.title}</span>
                )}
                {dir && <GridLink href={folderHref(dir)}>{dir}</GridLink>}
              </h2>
              <ChangeBlock c={c} why={r.message || undefined} />
            </section>
          );
        })}
      </div>
    </Pane>
  );
}

/**
 * On a concept's own page, the change that waits on it: its text as
 * proposed (what it changes a press away), and the same decision, role
 * permitting. One query more, made only when Proposed is chosen.
 */
export async function ProposedChange({
  id,
  request,
  back,
}: {
  /** The concept. */
  id: string;
  request: string;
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
      <ChangeContent c={c} first="proposed" />
      <Decide r={r} back={back} />
    </div>
  );
}
