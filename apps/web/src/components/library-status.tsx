import { CheckCircle2 } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { ReviewQueue } from "@/components/review-queue";
import { approveAllOf, reviewEntries } from "@/components/review-shelf";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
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
 */
export function FirstConcept({ reader = false }: { reader?: boolean }) {
  const prompt = reader ? READER_PROMPT : FIRST_PROMPT;
  return (
    <div className="flex flex-col items-start gap-3 py-10">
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

/** The review queue, or All clear: questions for an agent, files waiting, and Libro's proposals. */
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
  });
  return entries.length === 0 ? (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CheckCircle2 />
        </EmptyMedia>
        <EmptyTitle>All clear</EmptyTitle>
        <EmptyDescription>Nothing needs you right now.</EmptyDescription>
      </EmptyHeader>
    </Empty>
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
    <Card>
      <CardHeader>
        <CardTitle>Model</CardTitle>
        <CardDescription>Set with AI_GATEWAY_API_KEY (SELF_HOSTING.md).</CardDescription>
      </CardHeader>
      <CardContent>
        <ItemGroup>
          <Item size="sm">
            <ItemContent>
              <ItemTitle>Descriptions, tags, and duplicate checks</ItemTitle>
              <ItemDescription>
                {"off" in m ? `Off: ${m.off}` : <span className="font-mono">{m.model}</span>}
              </ItemDescription>
            </ItemContent>
          </Item>
        </ItemGroup>
      </CardContent>
    </Card>
  );
}
