import type { RevisionChanges as Changes, FieldChange } from "@librocat/core/history";
import { Fragment } from "react";
import { DiffLines } from "@/components/diff-lines";
import { NavLink } from "@/components/ui/nav-link";
import { formatDate, link } from "@/lib/utils";

/** A field's name, as the concept's own facts say it. */
const LABEL: Record<string, string> = {
  id: "Id",
  title: "Title",
  description: "Description",
  type: "Type",
  status: "Status",
  tags: "Tags",
  stale_after: "Review by",
  sources: "Sources",
  superseded_by: "Superseded by",
  verified: "Checked",
};

const STATUS: Record<string, string> = { stable: "Stable", draft: "Draft", deprecated: "Retired" };

/** A field's value in plain words; "None" when it had none. */
function wordsOf(field: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "None";
  if (field === "status") return STATUS[String(v)] ?? String(v);
  if (field === "stale_after") return formatDate(String(v).slice(0, 10));
  if (field === "verified") {
    const c = v as { by?: string; at?: string };
    return [c.by, c.at ? formatDate(c.at) : ""].filter(Boolean).join(", ");
  }
  if (Array.isArray(v)) return v.map(String).join(", ") || "None";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/**
 * What one version changed from the one before: each changed field, from
 * → to, then the body's lines removed and added (the change request's diff,
 * diff-lines.tsx), and the link to read that version whole. The first
 * version says it created the concept; one whose predecessor isn't kept
 * says so rather than guess.
 */
export function RevisionChanges({
  changes,
  href,
  context = 2,
}: {
  changes: Changes;
  /** Where to read this version in full; none when it's the version on screen. */
  href?: string;
  context?: number;
}) {
  const fields = changes.fields;
  const nothing = changes.previous === "kept" && fields.length === 0 && !changes.body;
  return (
    <div data-slot="revision-changes" className="flex min-w-0 flex-col gap-3 text-sm">
      {changes.previous === "none" && (
        <p className="text-muted-foreground">The first version: it created this concept.</p>
      )}
      {changes.previous === "missing" && (
        <p className="text-muted-foreground">
          The version before this one is no longer kept, so what changed isn't recorded.
        </p>
      )}
      {nothing && <p className="text-muted-foreground">Nothing a person reads changed.</p>}
      {fields.length > 0 && (
        <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-1">
          {fields.map((f: FieldChange) => (
            <Fragment key={f.field}>
              <dt className="text-muted-foreground">{LABEL[f.field] ?? f.field}</dt>
              <dd className="min-w-0 break-words">
                <span className="text-muted-foreground">{wordsOf(f.field, f.from)}</span>
                {" → "}
                <span>{wordsOf(f.field, f.to)}</span>
              </dd>
            </Fragment>
          ))}
        </dl>
      )}
      {changes.body && <DiffLines lines={changes.body} context={context} />}
      {href && (
        <NavLink href={href} prefetch={false} className={`self-start ${link}`}>
          Read this version in full
        </NavLink>
      )}
    </div>
  );
}
