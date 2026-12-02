import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { type Crumb, Here, PaneBar } from "@/components/explorer";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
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
  aside,
  children,
}: {
  crumbs: Crumb[];
  /** The place's actions: `sm` buttons, `outline` but for one filled. */
  actions?: ReactNode;
  here?: { value?: string; parent?: string; kids?: Record<string, TreeChildren> };
  /** A file is open: its own title is the screen's heading, not the breadcrumb's last word. */
  file?: boolean;
  /** A work page (a change request): the pane's whole width, as a list has it. */
  wide?: boolean;
  /**
   * A document's facts (what it's filed as, what it links to, its versions): from `xl` up
   * a column of their own at the pane's right content edge, starting level with the
   * title, the reading column centred in the room left. Below `xl` the page keeps them
   * in its own collapsed Details.
   */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      {here && <Here {...here} />}
      <PaneBar crumbs={crumbs} actions={actions} file={file} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col px-4 pt-2 pb-4 md:overflow-y-auto">
        {file && wide ? (
          <div className="flex w-full flex-col">{children}</div>
        ) : file ? (
          // A file alone: one column at a reading measure, centred in the pane; its facts beside it.
          <div className="flex w-full min-w-0 gap-10">
            <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col">{children}</div>
            {aside && (
              <aside
                aria-label="Details"
                className="w-80 shrink-0 pt-6 pb-6 max-xl:hidden print:hidden"
              >
                {aside}
              </aside>
            )}
          </div>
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

/**
 * A pane with nothing to list, the same everywhere (ui/empty.tsx, shadcn's
 * Empty): one icon, one sentence, and at most one thing to do, centred
 * under the header row at the same height in every place.
 */
export function PaneLine({
  children,
  action,
  icon,
}: {
  children: ReactNode;
  action?: ReactNode;
  /** What the place holds, as its icon; an inbox when it has none of its own. */
  icon?: ReactNode;
}) {
  return (
    <div className="pt-12">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">{icon ?? <Inbox />}</EmptyMedia>
          <EmptyDescription>{children}</EmptyDescription>
        </EmptyHeader>
        {action && <EmptyContent>{action}</EmptyContent>}
      </Empty>
    </div>
  );
}
