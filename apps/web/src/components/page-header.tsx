import { type Back, BackLink } from "@/components/back-link";

/**
 * A page's header, one shape for every dashboard page: on a detail page
 * (a file, a concept, a change request) its way back first (`back`, a
 * quiet button naming the Library tab it returns to); then its title in
 * the book face with its badges, at most one muted line under it (the
 * meta line), and its actions on the right (one filled button at most);
 * `nav`, a page's tabs, right under it. The space under it is the space
 * between sections.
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
  description?: React.ReactNode;
  back?: Back;
  nav?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-inner pt-section pb-section">
      {back && <BackLink {...back} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="type-title break-words">
            {title}
            {badges && (
              <span className="ml-3 inline-flex gap-2 align-middle font-sans tracking-normal">
                {badges}
              </span>
            )}
          </h1>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
      </div>
      {nav}
    </div>
  );
}

/** What follows a PageHeader: its notices, its sections or its list, a section's space apart. */
export function PageBody({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-section">{children}</div>;
}
