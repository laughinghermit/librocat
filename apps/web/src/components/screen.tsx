/**
 * A calm screen's parts (Home and Settings): one narrow reading column,
 * left-aligned under the bar, so lines stay short; blocks named in plain
 * type; rows divided by a single hairline, never boxed.
 */

/** Home's column (640px); `wide`, Settings' (720px: Billing's plans side by side). */
export function Screen({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`flex w-full flex-col ${wide ? "max-w-settings" : "max-w-reading"}`}>
      {children}
    </div>
  );
}

/** A block: its name, an action on the right, and what it holds. */
export function Block({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 className="text-base font-medium">{title}</h2>
        {action && <div className="flex shrink-0 items-center gap-5">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** Rows under single hairlines. */
export function Rows({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y border-y">{children}</ul>;
}
