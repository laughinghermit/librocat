import { Fragment, type ReactNode } from "react";
import { CrumbLink, Here, type TreeFolder, TreeToggle } from "@/components/explorer";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

/** A step of the way down to the open place; the last has no `href`. */
export type Crumb = { label: string; href?: string };

/**
 * The explorer's main pane, one shape for every place (docs/design.md,
 * "The explorer"): a bar that never moves (the folders' button, the
 * breadcrumb, and the place's own actions at its end), and under it the
 * place, scrolling inside the pane: a folder's list fitted to the window,
 * or a file alone. `here`: what the tree is told (explorer.tsx Here).
 */
export function Pane({
  crumbs,
  actions,
  here,
  file = false,
  children,
}: {
  crumbs: Crumb[];
  /** The place's actions: `sm` buttons, `outline` but for one filled. */
  actions?: ReactNode;
  here?: { value?: string; path?: string; folders?: TreeFolder[] };
  /** A file is open: its own title is the screen's heading, not the breadcrumb's last word. */
  file?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      {here && <Here {...here} />}
      <div className="flex h-12 min-w-0 shrink-0 items-center gap-2 border-b px-4 md:px-6">
        <TreeToggle />
        <Breadcrumb className="flex-1">
          <BreadcrumbList>
            {crumbs.map((c, i) => (
              <Fragment key={`${c.label}:${c.href ?? ""}`}>
                {i > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {c.href ? (
                    <CrumbLink href={c.href}>{c.label}</CrumbLink>
                  ) : (
                    <BreadcrumbPage heading={!file}>{c.label}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col px-4 pt-2 pb-4 md:overflow-y-auto md:px-6">
        {children}
      </div>
    </>
  );
}

/**
 * A file alone in the pane: its title in the book face, at most one muted
 * line under it, then the document at the reading width.
 */
export function FileHead({
  title,
  badges,
  meta,
}: {
  title: string;
  badges?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-1 pt-6 pb-6">
      <h1 className="type-title min-w-0 break-words">
        {title}
        {badges && (
          <span className="ml-3 inline-flex gap-2 align-middle font-sans tracking-normal">
            {badges}
          </span>
        )}
      </h1>
      {meta && <p className="text-sm text-muted-foreground">{meta}</p>}
    </header>
  );
}

/** A pane with nothing to list: one calm line, and at most one thing to do. */
export function PaneLine({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-inner pt-6">
      <p className="max-w-reading text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}
