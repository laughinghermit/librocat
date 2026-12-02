import { type Back, BackLink } from "@/components/back-link";
import { cn } from "@/lib/utils";

/**
 * A page's header, one shape for every dashboard page: on a detail page
 * (a file, a concept, a change request) its way back first (`back`, a
 * quiet button naming the Library tab it returns to); then one row, its
 * title in the book face with its badges and its actions on the right,
 * centred on the title (one filled button at most); at most one muted line
 * under the title (the meta line: what it is, who, when); `nav`, a page's
 * tabs, right under it. On a phone the actions go under the meta line, so
 * a title and what it says of itself stay together. The space under it is
 * the space between sections.
 */
export function PageHeader({
  title,
  badges,
  description,
  back,
  nav,
  children,
}: {
  title: string;
  /** A status beside the title (a concept's Draft, a request's Waiting). */
  badges?: React.ReactNode;
  /** The meta line: one short muted line. */
  description?: React.ReactNode;
  back?: Back;
  nav?: React.ReactNode;
  /** The page's actions: `default` size buttons, `outline` but for the one filled. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-inner pt-section pb-section">
      {back && <BackLink {...back} />}
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2",
          // With a meta line, a phone stacks: title, line, actions.
          description && "max-sm:grid-cols-1",
        )}
      >
        <h1 className="type-title min-w-0 break-words">
          {title}
          {badges && (
            <span className="ml-3 inline-flex gap-2 align-middle font-sans tracking-normal">
              {badges}
            </span>
          )}
        </h1>
        {children && (
          <div
            className={cn(
              "flex flex-wrap items-center gap-2",
              description ? "max-sm:row-start-3 max-sm:pt-2 sm:justify-end" : "justify-end",
            )}
          >
            {children}
          </div>
        )}
        {description && (
          <p className="text-sm text-muted-foreground sm:col-span-2">{description}</p>
        )}
      </div>
      {nav}
    </div>
  );
}

/** What follows a PageHeader: its notices, its sections or its list, a section's space apart. */
export function PageBody({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-section">{children}</div>;
}
