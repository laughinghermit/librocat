import { Capped } from "@/components/capped";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { NavLink } from "@/components/ui/nav-link";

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
      className="grid grid-cols-1 gap-inner border-t py-part first:border-t-0 first:pt-0 md:grid-cols-[var(--spacing-aside)_minmax(0,1fr)] md:gap-x-12"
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

/**
 * One part of a Settings page (shadcn's FieldSet): its legend, at most one
 * short muted line under it (`description`; `note`, what the part does, in
 * a sentence or two; `action`, the part's own button, at that line's
 * right), then its fields, a hairline above each part but the first. Its
 * settings are SettingRows; a list or a form follows as `children`.
 * `step`: a part of a few to follow in order (Connect's), its number in a
 * small circle before its name (shadcn's Steps).
 */
export function SettingsSection({
  title,
  description,
  note,
  action,
  children,
  id,
  step,
}: {
  step?: number;
  title: React.ReactNode;
  description?: React.ReactNode;
  note?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  id?: string;
}) {
  return (
    // The hairline is the wrapper's: a fieldset's own border would run through its legend.
    <div id={id} className="border-t py-part first:border-t-0 first:pt-0">
      <FieldSet className="min-w-0">
        {/* A heading inside the legend: a screen reader's list of headings still names the section. */}
        <FieldLegend className="mb-2">
          <h2 className="flex items-center gap-2">
            {step !== undefined && (
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums"
              >
                {step}
              </span>
            )}
            {title}
          </h2>
        </FieldLegend>
        {(description || note || action) && (
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
              {description && <FieldDescription>{description}</FieldDescription>}
              {note && <SectionNote>{note}</SectionNote>}
            </div>
            {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
          </div>
        )}
        {children}
      </FieldSet>
    </div>
  );
}

/** A section's settings (shadcn's FieldGroup): one under the other, evenly spaced. */
export function SettingRows({ children }: { children: React.ReactNode }) {
  return <FieldGroup>{children}</FieldGroup>;
}

/**
 * One setting (shadcn's Field), the same everywhere in Settings. A switch
 * or a button: its name and one muted line at the left, the control at the
 * column's right edge (under them when the column is too narrow).
 * `stacked`, a text field: its name above, the field the column's width,
 * the muted line under it.
 */
export function SettingRow({
  title,
  description,
  stacked = false,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  stacked?: boolean;
  children?: React.ReactNode;
}) {
  if (stacked) {
    return (
      <Field>
        <FieldTitle>{title}</FieldTitle>
        {children}
        {description && <FieldDescription>{description}</FieldDescription>}
      </Field>
    );
  }
  return (
    <Field orientation="responsive">
      <FieldContent>
        <FieldTitle>{title}</FieldTitle>
        {description && <FieldDescription>{description}</FieldDescription>}
      </FieldContent>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </Field>
  );
}

/** A section's words: muted, at reading width. */
export function SectionNote({ children }: { children: React.ReactNode }) {
  return <p className="max-w-measure text-sm text-pretty text-muted-foreground">{children}</p>;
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
    <div className={ruled ? "flex flex-col border-t pt-part empty:hidden" : "flex flex-col"}>
      {children}
    </div>
  );
}

/**
 * Named facts in a section (a concept's shelf, tags and links; what a
 * version changed): the name muted in a narrow column, its value beside it.
 */
export function Facts({
  children,
  stacked = false,
}: {
  children: React.ReactNode;
  /** In a narrow column (a document's facts beside it): each name, small, over its value. */
  stacked?: boolean;
}) {
  return stacked ? (
    // Each name is a small heading over its values: 20px above it, 6px under it.
    <dl className="flex flex-col text-sm [&>dd]:pb-5 [&>dd:last-child]:pb-0 [&>dt]:pb-1.5 [&>dt]:text-xs [&>dt]:font-medium">
      {children}
    </dl>
  ) : (
    <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">{children}</dl>
  );
}

/**
 * A fact with several values (a concept's links, its versions, a file's
 * sources), as an IDE's outline lists them: one a row, cut with an
 * ellipsis (`FactItem`'s `title` says it whole), the first five and then
 * "Show all N".
 */
export function FactList({ children }: { children: React.ReactNode }) {
  return (
    <ul className="flex flex-col gap-1">
      <Capped limit={5} list>
        {children}
      </Capped>
    </ul>
  );
}

/**
 * A fact's value that is a thing to open (a related concept, a source
 * file): its icon and its title on one line, in the text's own colour as
 * the tree's rows are; green and underlined under the pointer or focus.
 */
export function FactRow({
  href,
  title,
  icon,
}: {
  href: string;
  title: string;
  icon: React.ReactNode;
}) {
  return (
    <li title={title} className="min-w-0">
      <NavLink
        href={href}
        prefetch={false}
        className="flex min-w-0 items-center gap-2 rounded-sm underline-offset-4 outline-none hover:text-primary hover:underline focus-visible:text-primary focus-visible:underline [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
      >
        {icon}
        <span className="truncate">{title}</span>
      </NavLink>
    </li>
  );
}

export function FactItem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li title={title} className="truncate">
      {children}
    </li>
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
