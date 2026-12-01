/**
 * A page's title, in the book face, at most one muted line under it, and
 * its actions on the right (one filled button at most); `nav`, a page's
 * tabs, sits right under it. Every dashboard page opens with it; the space
 * under it is the space between sections.
 */
export function PageHeader({
  title,
  description,
  nav,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  nav?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-block pt-section pb-section">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="type-title">{title}</h1>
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
