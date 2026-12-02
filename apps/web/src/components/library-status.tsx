import { CopyButton } from "@/components/copy-button";
import { AgentWaiting, ReviewQueue } from "@/components/review-queue";
import { approveAllOf, reviewEntries } from "@/components/review-shelf";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import type { Library, Status } from "@/lib/librocat";
import { agentLine } from "@/lib/review-groups";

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
 * A new library's Library: one sentence, and what to tell an agent. Gone
 * once there is a concept. A Reader's agents search instead. `page`: it is
 * the whole screen (no tabs yet), so it's the page's empty state
 * (ui/empty.tsx); inside the Concepts tab it's a list's quiet lines. The
 * sentence, and its one-press copy, show only while no agent is connected
 * (`connected` false): a connected agent saves as it works, unasked, and
 * the screen says so in a line.
 */
export function FirstConcept({
  reader = false,
  page = false,
  connected = true,
}: {
  reader?: boolean;
  page?: boolean;
  connected?: boolean;
}) {
  const prompt = reader ? READER_PROMPT : FIRST_PROMPT;
  // An agent is connected: what it does unasked, in a sentence; nothing to copy.
  if (connected) {
    const line = reader
      ? "Concepts show here once an agent saves them."
      : "Your agent saves what's worth keeping as it works. To start now, tell it what to save.";
    return page ? (
      <Empty size="page">
        <EmptyHeader>
          <EmptyTitle>Nothing here yet</EmptyTitle>
          <EmptyDescription>{line}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    ) : (
      <p className="text-sm text-muted-foreground">Nothing here yet. {line}</p>
    );
  }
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

/** What to tell an agent about what waits for one, while none is connected. */
const WAITING_PROMPT = "Check librocat's review shelf and do what's waiting for an agent.";

/**
 * Needs you: what waits for the person, by what they're asked to do
 * (approve changes, check merges, confirm, retire), and under it one quiet
 * line for what an agent does first (questions with no answer, files no
 * concept cites, concepts past their review date, pairs to draft a merge
 * for), which opens to its rows. With nothing for the person, one line
 * says so. Agents and Libro prepare; a person approves.
 */
export function NeedsYou({
  review,
  back,
  readOnly = false,
  admin = false,
  approvals = false,
  oldest = false,
  connected = true,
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
  /** Whether an agent is connected to the library: what waits for one says so. */
  connected?: boolean;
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
  const mine = entries.filter((e) => e.route === "person");
  const theirs = entries.filter((e) => e.route === "agent");
  return (
    <ReviewQueue
      entries={mine}
      bulk={readOnly || (approvals && !admin) ? {} : approveAllOf(review.shelf, admin)}
      base={back}
      waiting={
        theirs.length > 0 && (
          <AgentWaiting
            {...agentLine(theirs.length, connected)}
            rows={theirs.map((e) => ({ key: e.key, node: e.node }))}
            base={back}
          >
            {!connected && !readOnly && <CopyButton value={WAITING_PROMPT} text="Copy prompt" />}
          </AgentWaiting>
        )
      }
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
