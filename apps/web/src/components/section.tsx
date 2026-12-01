/**
 * One part of a dashboard page: its name, a line under it only where that
 * line prevents a mistake, an action on the right, and what it holds.
 * Sections are divided by a hairline above each but the first, not by cards.
 */
export function Section({
  title,
  description,
  action,
  children,
  id,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="flex flex-col gap-5 border-t pt-8 first:border-t-0 first:pt-0">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h2 className="text-base font-medium">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** A page's sections, one under the other, with air between. */
export function Sections({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-8">{children}</div>;
}
