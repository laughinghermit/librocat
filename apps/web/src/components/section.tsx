/**
 * One part of a Settings page, in two columns: its name (and at most one
 * short muted line) in a fixed left column, what it does and its controls
 * in the right one, a hairline above each but the first. Under `md` the
 * columns stack. `note` is the right column's explanation, one short line,
 * with `action` (a switch, a button) beside it; `children` follow under
 * them, at the right column's full width. Every page that has named parts
 * uses it: Settings, a concept's Details, History and Files, a change
 * request, a file's concepts.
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
          // A button too wide to sit beside the words on a phone goes under them; a switch stays beside.
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            {note ? (
              <div className="min-w-0 flex-1 basis-56">
                <SectionNote>{note}</SectionNote>
              </div>
            ) : (
              <span />
            )}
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

/**
 * A page's sections, one under the other, divided by hairlines. `ruled`:
 * they follow something that isn't a section (a concept's text, a file's
 * preview), so the first has its hairline too.
 */
export function Sections({
  children,
  ruled = false,
}: {
  children: React.ReactNode;
  ruled?: boolean;
}) {
  return (
    <div className={ruled ? "flex flex-col border-t pt-section empty:hidden" : "flex flex-col"}>
      {children}
    </div>
  );
}

/**
 * Named facts in a section (a concept's shelf, tags and links; what a
 * version changed): the name muted in a narrow column, its value beside it.
 */
export function Facts({ children }: { children: React.ReactNode }) {
  return (
    <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">{children}</dl>
  );
}

export function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** A page's notices (alerts), one under the other, before its sections. */
export function Notices({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-inner empty:hidden">{children}</div>;
}
