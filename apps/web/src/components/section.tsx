import { Capped } from "@/components/capped";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";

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

/**
 * One part of a Settings page: its heading over what it holds (at most one
 * short muted line under the heading, `description`; `note`, what the part
 * does, in a sentence or two; `action`, the part's own button, at the
 * heading's right), a hairline above each but the first. Its settings are
 * SettingRows; a list or a form follows as `children`, at the full width.
 */
export function SettingsSection({
  title,
  description,
  note,
  action,
  children,
  id,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  note?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  id?: string;
}) {
  return (
    <section
      id={id}
      className="flex flex-col gap-3 border-t py-section first:border-t-0 first:pt-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
          <h2 className="type-heading">{title}</h2>
          {description && (
            <p className="max-w-measure text-sm text-muted-foreground">{description}</p>
          )}
          {note && <SectionNote>{note}</SectionNote>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** A section's settings, one row each, a hairline between them. */
export function SettingRows({ children }: { children: React.ReactNode }) {
  return <ItemGroup>{children}</ItemGroup>;
}

/**
 * One setting, the same row everywhere in Settings: its name, one muted
 * line under it, and its control (a switch, a button, a field) at the
 * row's right edge; under them on a phone when it doesn't fit beside.
 */
export function SettingRow({
  title,
  description,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Item variant="flush" size="sm">
      <ItemContent>
        <ItemTitle>{title}</ItemTitle>
        {description && <ItemDescription full>{description}</ItemDescription>}
      </ItemContent>
      {children && <ItemActions>{children}</ItemActions>}
    </Item>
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
    <div className={ruled ? "flex flex-col border-t pt-section empty:hidden" : "flex flex-col"}>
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
    <dl className="flex flex-col text-sm [&>dd]:pb-4 [&>dd:last-child]:pb-0 [&>dt]:pb-1 [&>dt]:text-xs">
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
