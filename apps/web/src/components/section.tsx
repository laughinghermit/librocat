/**
 * One part of a Settings page, in two columns: its name (and at most one
 * short muted line) in a fixed left column, what it does and its controls
 * in the right one, a hairline above each but the first. Under `md` the
 * columns stack. `note` is the right column's explanation, with `action`
 * (a switch, a button) beside it; `children` follow under them, at the
 * right column's full width.
 */
export function Section({
  title,
  description,
  note,
  action,
  children,
  id,
}: {
  title: React.ReactNode;
  /** One short line under the name, in the left column. */
  description?: React.ReactNode;
  /** What the section does, in words, at the top of the right column. */
  note?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  id?: string;
}) {
  return (
    <section
      id={id}
      className="grid grid-cols-1 gap-inner border-t py-section first:border-t-0 first:pt-0 md:grid-cols-[var(--spacing-aside)_minmax(0,1fr)] md:gap-x-12"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="type-heading">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-inner">
        {(note || action) && (
          <div className="flex items-start justify-between gap-6">
            {note ? <SectionNote>{note}</SectionNote> : <span />}
            {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

/** A section's words: muted, at reading width. */
export function SectionNote({ children }: { children: React.ReactNode }) {
  return <p className="max-w-reading text-sm text-pretty text-muted-foreground">{children}</p>;
}

/** A page's sections, one under the other, divided by hairlines. */
export function Sections({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col">{children}</div>;
}

/** A page's notices (alerts), one under the other, before its sections. */
export function Notices({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-inner empty:hidden">{children}</div>;
}
