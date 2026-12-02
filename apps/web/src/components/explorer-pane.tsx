import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { type Crumb, Here, PaneBar } from "@/components/explorer";
import { FactsSide } from "@/components/facts-side";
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
 * "The explorer"): one header row that never moves and is the same on
 * every screen (explorer.tsx PaneBar: the breadcrumb, the search, Add),
 * and under it the place, scrolling inside the
 * pane: a folder's list fitted to the window, or a file alone: its
 * document in a centred reading column with its facts beside the text
 * (`facts`, facts-side.tsx): part of the document, never a third pane. `here`: what the tree is told (explorer.tsx Here).
 */
export function Pane({
  crumbs,
  here,
  file = false,
  wide = false,
  facts,
  action,
  children,
}: {
  /**
   * The document's one action ("Request a change"): the first thing in the facts column from
   * `xl`, level with the title, so the title has its line to itself. Below `xl` FileHead
   * shows the same action on a line of its own under the meta line.
   */
  action?: ReactNode;
  /** A document's facts, in the right side bar. */
  facts?: ReactNode;
  crumbs: Crumb[];
  here?: { value?: string; parent?: string; name?: string; kids?: Record<string, TreeChildren> };
  /** A file is open: its own title is the screen's heading, not the breadcrumb's last word. */
  file?: boolean;
  /** A work page (a change request): the pane's whole width, as a list has it. */
  wide?: boolean;
  children: ReactNode;
}) {
  const content = (
    // The page's main landmark: what the header row is about.
    <main className="scroll-quiet flex min-h-0 min-w-0 flex-1 flex-col px-4 pt-2 pb-4 md:overflow-y-auto md:pr-2">
      {file && wide ? (
        <div className="flex w-full flex-col">{children}</div>
      ) : file && facts !== undefined ? (
        // A document and its facts: one centred block, the text at a reading measure and the
        // facts right beside it from `xl` (under it below that). The pair is centred as one.
        <div className="page-block flex min-w-0 flex-col max-xl:max-w-2xl xl:flex-row xl:gap-12">
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
          <FactsSide action={action}>{facts}</FactsSide>
        </div>
      ) : file ? (
        // A file alone: one column at a reading measure, centred in the room it has.
        <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col">{children}</div>
      ) : (
        // A list: one centred block, so its right-hand columns sit near the names they describe
        // on a wide window. It fills the pane up to that width; the pager ends at its edge.
        <div className="list-block flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      )}
    </main>
  );
  return (
    <>
      {here && <Here {...here} />}
      <PaneBar crumbs={crumbs} file={file} />
      {content}
    </>
  );
}

/**
 * A file alone in the pane: its title in the book face, its gist (a
 * concept's description: what it says, in a line), at most one muted line
 * of who and when, then the document, in the pane's one centred column
 * (72 characters or so: `Pane file`). `action`: the document's one action
 * (a concept's Request a change), at the right end of the title's line,
 * on the document block's right edge.
 */
export function FileHead({
  title,
  badges,
  gist,
  meta,
  action,
}: {
  title: string;
  badges?: ReactNode;
  action?: ReactNode;
  /** What the file says, in a line: under the title, and nowhere else. */
  gist?: string;
  meta?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-1 pt-6 pb-6">
      {/* The rhythm under a title: 8px to its gist, 4px to the meta line, 24px to what follows. */}
      <h1 className="type-title mb-1 min-w-0 break-words">
        {title}
        {badges && (
          <span className="ml-3 inline-flex gap-2 align-middle font-sans tracking-normal">
            {badges}
          </span>
        )}
      </h1>
      {gist && <p className="text-base text-pretty text-muted-foreground">{gist}</p>}
      {meta && <p className="text-sm text-muted-foreground">{meta}</p>}
      {/* Below `xl` the facts are under the text: the action has a line of its own here. */}
      {action && <div className="flex pt-3 xl:hidden print:hidden">{action}</div>}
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
