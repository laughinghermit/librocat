import { CopyButton } from "@/components/copy-button";
import { ReviewQueue } from "@/components/review-queue";
import { approveAllOf, reviewEntries } from "@/components/review-shelf";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyLine,
  EmptyTitle,
} from "@/components/ui/empty";
import type { Library, Status } from "@/lib/librocat";

/** What needs the person, as the Library reads it. */
type Review = NonNullable<Library["review"]>;

// A new library's Library, Needs you's review queue, and a self-hosted
// library's model.

/** What to tell an agent first: copied from the first-run card. */
const FIRST_PROMPT =
  "Save to librocat how we deploy: the steps, who approves, and how to roll back.";
/** A Reader's agents search; they don't save. */
const READER_PROMPT = "Search librocat for how we deploy.";

/**
 * A new library's Library: one sentence, and what to tell an agent, to
 * copy. Gone once there is a concept. A Reader's agents search instead.
 * `page`: it is the whole screen (no tabs yet), so it's the page's empty
 * state (ui/empty.tsx); inside the Concepts tab it's a list's quiet lines.
 */
export function FirstConcept({
  reader = false,
  page = false,
}: {
  reader?: boolean;
  page?: boolean;
}) {
  const prompt = reader ? READER_PROMPT : FIRST_PROMPT;
  if (page) {
    return (
      <Empty size="page">
        <EmptyHeader>
          <EmptyTitle>Nothing here yet</EmptyTitle>
          <EmptyDescription>
            {reader ? "Ask your agent something:" : "Tell your agent to save something:"}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <p>“{prompt}”</p>
          <CopyButton value={prompt} text="Copy prompt" size="default" />
        </EmptyContent>
      </Empty>
    );
  }
  return (
    <div className="flex flex-col items-start gap-inner">
      <p className="text-sm text-muted-foreground">
        {reader
          ? "Nothing here yet. Ask your agent something:"
          : "Nothing here yet. Tell your agent to save something:"}
      </p>
      <p className="text-sm">“{prompt}”</p>
      <CopyButton value={prompt} text="Copy prompt" />
    </div>
  );
}

/**
 * Needs you's rows: questions for an agent, files waiting, and Libro's
 * proposals and agents' change requests; with none, one line says so.
 */
export function NeedsYou({
  review,
  back,
  readOnly = false,
  admin = false,
  approvals = false,
  oldest = false,
}: {
  review: Review;
  back: string;
  /** A Reader's: the rows without their buttons. */
  readOnly?: boolean;
  /** Whether the viewer is an Admin, and whether the library approves changes (only Admins decide). */
  admin?: boolean;
  approvals?: boolean;
  /** Oldest first; else newest first (`?sort=`). */
  oldest?: boolean;
}) {
  const entries = reviewEntries({
    items: review.shelf,
    titles: review.titles,
    back,
    gaps: review.questions.gaps,
    waiting: review.waiting,
    readOnly,
    decides: admin || !approvals,
    oldest,
    rows: "line",
  });
  return entries.length === 0 ? (
    <EmptyLine>Nothing needs you.</EmptyLine>
  ) : (
    <ReviewQueue
      entries={entries}
      actions={readOnly || (approvals && !admin) ? [] : approveAllOf(review.shelf, admin)}
      base={back}
    />
  );
}

export type ModelStatus = NonNullable<Status["models"]>;

/** A self-hosted librocat has no plan; it shows what runs its model instead. */
export function Models({ models }: { models: ModelStatus }) {
  const m = models.jev;
  return (
    <section className="flex flex-col gap-1 border-t pt-section">
      <h2 className="type-heading">Model</h2>
      <p className="text-sm text-muted-foreground">
        Descriptions, tags, and duplicate checks:{" "}
        {"off" in m ? (
          `off: ${m.off}`
        ) : (
          <span className="font-mono text-foreground">{m.model}</span>
        )}
        . Set with AI_GATEWAY_API_KEY (SELF_HOSTING.md).
      </p>
    </section>
  );
}
