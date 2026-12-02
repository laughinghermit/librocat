import type { ReactNode } from "react";
import { type Crumb, Here, PaneBar } from "@/components/explorer";
import type { TreeChildren } from "@/lib/explorer";

export type { Crumb };

/**
 * The explorer's main pane, one shape for every place (docs/design.md,
 * "The explorer"): one header row that never moves (explorer.tsx PaneBar:
 * the side bar's button, the breadcrumb, the place's own actions, the
 * search, Add and Connect), and under it the place, scrolling inside the
 * pane: a folder's list fitted to the window, or a file alone. `here`:
 * what the tree is told (explorer.tsx Here).
 */
export function Pane({
  crumbs,
  actions,
  here,
  file = false,
  wide = false,
  children,
}: {
  crumbs: Crumb[];
  /** The place's actions: `sm` buttons, `outline` but for one filled. */
  actions?: ReactNode;
  here?: { value?: string; parent?: string; kids?: Record<string, TreeChildren> };
  /** A file is open: its own title is the screen's heading, not the breadcrumb's last word. */
  file?: boolean;
  /** A file that needs the room (a change request's diffs): the pane's width, on the lists' edge. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      {here && <Here {...here} />}
      <PaneBar crumbs={crumbs} actions={actions} file={file} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col px-4 pt-2 pb-4 md:overflow-y-auto">
        {file && wide ? (
          <div className="flex w-full max-w-work flex-col">{children}</div>
        ) : file ? (
          // A file alone: one column at a reading measure, centred in the pane.
          <div className="mx-auto flex w-full max-w-2xl flex-col">{children}</div>
        ) : (
          children
        )}
      </div>
    </>
  );
}

/**
 * A file alone in the pane: its title in the book face, at most one muted
 * line under it, then the document, in the pane's one centred column
 * (72 characters or so: `Pane file`).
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
