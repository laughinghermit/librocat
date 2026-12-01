import { AlertTriangle, Info } from "lucide-react";
import Link from "next/link";
import { AttachProvider, DropZone } from "@/components/attach-files";
import { ButtonLink } from "@/components/button-link";
import { ConceptList } from "@/components/concept-list";
import { ConceptView } from "@/components/concept-view";
import { ConnectButton } from "@/components/connect-panel";
import { DoneToast } from "@/components/done-toast";
import { FileList } from "@/components/file-list";
import { LibraryAdd } from "@/components/library-add";
import { FirstConcept, Models } from "@/components/library-status";
import { LibraryView } from "@/components/library-tabs";
import { LIBRARY, LibraryToolbar } from "@/components/library-toolbar";
import { LinkPending } from "@/components/link-pending";
import { PageBody, PageHeader } from "@/components/page-header";
import { RefreshWhile } from "@/components/refresh-while";
import { KIND } from "@/components/review-shelf";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemEntry,
  ItemEntryTitle,
  ItemGroup,
  ItemGroupLabel,
} from "@/components/ui/item";
import { needsHref, planLine } from "@/lib/home";
import { REVIEW } from "@/lib/hrefs";
import {
  conceptHref,
  getLibrary,
  getMe,
  type Library,
  type LibraryFilters,
  mcpUrl,
  originOf,
  sourceHref,
} from "@/lib/librocat";
import { selfHost } from "@/lib/self-host";
import { cn, formatBytes, formatDate, quiet, stillReading } from "@/lib/utils";

type Source = Library["sources"][number];

/** One plain word or two for where a file stands. */
export function statusOf(s: { status?: string; unread?: boolean }): string {
  if (s.status === "processing") return "Reading…";
  if (s.status === "failed") return "Couldn't read it";
  if (s.unread) return "Not cited yet";
  return "Ready";
}

/** What a Settings action did, from `?done=` (they land here), and a file's deletion. */
const DONE: Record<string, string> = {
  deleted: "File deleted",
  emptied: "The library is empty",
  removed: "The library is deleted",
  left: "You left the library",
};

/**
 * The dashboard's main screen, the Library, top to bottom: its title with
 * Connect an agent (the one filled button) and a quiet Add; the search,
 * with one Filter; what needs you, pinned while something does; the
 * timeline, newest first under day headings, a row opening in place (`open`
 * is the concept the address names, already open); and one line on the
 * plan. A new library has no timeline: one sentence, and its first step.
 * One counted call (convex/dashboard.ts library), and who you are, which
 * the layout read already.
 */
export async function ConceptLibrary({
  filters,
  open,
  rev,
  libro,
  error: saveError,
  tab,
}: {
  filters: LibraryFilters;
  /** `concepts` or `files`: what the list shows. With none, concepts. */
  tab?: string;
  open?: string;
  rev?: string;
  libro?: string;
  /** What went wrong saving a link or deleting a file. */
  error?: string;
}) {
  const { after, ...rest } = filters;
  const filtering = Object.values(rest).some(Boolean);
  const [{ data, error }, { data: me }, remote] = await Promise.all([
    // What needs you, pinned over the timeline, is in the same call.
    getLibrary(filters, { needs: !filtering && !after }),
    getMe(),
    mcpUrl(),
  ]);
  const ws = me?.workspace ?? null;
  // A Reader (and their agents) only read: no adding, no deciding.
  const reader = ws?.role === "reader";
  const items = data?.concepts ?? [];
  const next = data?.cursor ?? null;
  const keep = new URLSearchParams(
    Object.entries({ ...rest, ...(after ? { after } : {}) }).filter((e): e is [string, string] =>
      Boolean(e[1]),
    ),
  );
  const kept = keep.size > 0 ? `?${keep}` : "";
  const listHref = `${LIBRARY}${kept}`;
  const openAt = open === undefined ? -1 : items.findIndex((c) => c.id === open);
  const listed = openAt >= 0;
  const status = data?.status ?? null;
  // The concepts the list shows: not the thesaurus, librocat's own (Libro
  // keeps it), which the list and the type filters leave out too.
  const conceptTotal = status ? status.concepts - (status.by_type.Thesaurus ?? 0) : 0;
  // A new library: no timeline, its first step instead.
  const empty = Boolean(status && conceptTotal === 0 && !data?.sources.length && !filtering);
  // Files but no concept yet: the timeline is the first step, the files a Filter away.
  const noConcepts = Boolean(status && conceptTotal === 0 && !filtering);
  // Before any agent: Connect an agent is the screen's one step, in its body.
  const noAgent = empty && data?.agentConnected === false;
  const needs = !reader && data?.needs && data.needs.count > 0 ? data.needs : null;
  const plan = !selfHost && ws ? planLine(ws) : null;

  const needsGroup = needs && (
    <section aria-labelledby="needs-you" className="flex flex-col">
      <ItemGroupLabel id="needs-you">Needs you</ItemGroupLabel>
      <div className="border-y">
        <ItemGroup>
          {needs.items.map((item) => (
            <Item key={item.id} variant="line" size="sm">
              <ItemContent className="min-w-0">
                <ItemEntry>
                  <ItemEntryTitle>{item.title}</ItemEntryTitle>
                </ItemEntry>
                <ItemDescription>{KIND[item.kind]}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <ButtonLink
                  href={needsHref(item)}
                  size="sm"
                  variant="outline"
                  className="relative"
                  prefetch={false}
                >
                  Review
                  <LinkPending />
                </ButtonLink>
              </ItemActions>
            </Item>
          ))}
          {needs.count > needs.items.length && (
            <Item variant="line" size="sm">
              <Link href={REVIEW} prefetch={false} className={quiet}>
                {(needs.count - needs.items.length).toLocaleString("en-US")}
                {needs.capped ? "+" : ""} more need you
              </Link>
            </Item>
          )}
        </ItemGroup>
      </div>
    </section>
  );

  const timeline = (
    <div className="flex flex-col gap-section">
      {needsGroup}
      {data?.capped && (
        <p className="text-sm text-muted-foreground">
          The {data.concepts.length} best matches. Add a word or a filter to narrow it.
        </p>
      )}
      {open !== undefined && !listed && (
        <ConceptView id={open} rev={rev} libro={libro} close={listHref} />
      )}
      <DropZone disabled={reader}>
        {noConcepts ? (
          <FirstConcept reader={reader} />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-start gap-inner">
            <p className="text-sm text-muted-foreground">
              {next
                ? "None here yet: more concepts are further back."
                : "Nothing matches. Try another word or filter."}
            </p>
            <div className="flex gap-2">
              {next && (
                <ButtonLink
                  href={pageHref({ ...rest, after: next })}
                  variant="outline"
                  size="sm"
                  prefetch={false}
                >
                  Look further
                </ButtonLink>
              )}
              <ButtonLink href={LIBRARY} variant="ghost" size="sm" prefetch={false}>
                Clear filters
              </ButtonLink>
            </div>
          </div>
        ) : (
          <ConceptList
            key={listHref}
            items={items.map((c) => ({
              row: {
                id: c.id,
                title: c.title || c.id,
                description: ("snippet" in c && c.snippet) || c.description || "",
                snippet: "snippet" in c && Boolean(c.snippet),
                type: c.type,
                status: c.status,
                cites: c.cites,
                updatedAt: "updated_at" in c ? c.updated_at : undefined,
                by: c.by,
              },
              href: `${conceptHref(c.id)}${kept}`,
              view: c.id === open ? <ConceptView id={c.id} rev={rev} libro={libro} /> : undefined,
            }))}
            listHref={listHref}
            openAt={openAt}
            more={next ? pageHref({ ...rest, after: next }) : null}
          />
        )}
      </DropZone>
    </div>
  );

  return (
    <AttachProvider>
      <PageHeader title="Library">
        {data && !reader && <LibraryAdd canSaveLinks={data.canSaveLinks} />}
        {!noAgent && <ConnectButton remote={remote} />}
      </PageHeader>
      <DoneToast messages={DONE} />
      <RefreshWhile active={(data?.sources ?? []).some(stillReading)} />
      <PageBody>
        {/* One alert slot: what went wrong, else a Reader's word (said here only). */}
        {saveError || error ? (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertDescription>{saveError ?? error}</AlertDescription>
          </Alert>
        ) : reader ? (
          <Alert>
            <Info />
            <AlertDescription>
              You can read this library. Its admins can make you an Editor, so your agents can add
              to it.
            </AlertDescription>
          </Alert>
        ) : null}
        {data && (
          <LibraryView
            initial={tab === "files" && !empty ? "files" : "concepts"}
            toolbar={
              !empty && (
                <LibraryToolbar
                  types={data.types}
                  counts={{ concepts: conceptTotal, files: data.sources.length }}
                />
              )
            }
            concepts={
              empty ? (
                <div className="flex flex-col gap-section">
                  {needsGroup}
                  <DropZone disabled={reader}>
                    {noAgent ? (
                      <div className="flex max-w-reading flex-col items-start gap-inner">
                        <p className="type-lede">
                          Connect your first agent. What it saves here, every agent you connect can
                          search.
                        </p>
                        <ConnectButton remote={remote} />
                      </div>
                    ) : (
                      <FirstConcept reader={reader} />
                    )}
                  </DropZone>
                </div>
              ) : (
                timeline
              )
            }
            files={<Files sources={data.sources} reader={reader} />}
          />
        )}
        {status?.models && <Models models={status.models} />}
        {/* The foot: the plan in one line, and the whole review queue (what agents couldn't
            find and files waiting too, which the pinned rows leave out). */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          {plan ? (
            <Link
              href="/dashboard/billing"
              prefetch={false}
              className={cn(quiet, "tabular-nums", plan.near && "text-destructive")}
            >
              {plan.text}
            </Link>
          ) : (
            <span />
          )}
          {!reader && (
            <Link href={REVIEW} prefetch={false} className={quiet}>
              Everything that needs you
            </Link>
          )}
        </div>
      </PageBody>
    </AttachProvider>
  );
}

const pageHref = (filters: LibraryFilters) => {
  const q = new URLSearchParams(
    Object.entries(filters).filter((e): e is [string, string] => Boolean(e[1])),
  );
  return `${LIBRARY}${q.size ? `?${q}` : ""}`;
};

/**
 * The library's files, newest first, when the Filter shows them: each its
 * kind and one line, opening its own page. No files yet: where to add them.
 */
function Files({ sources, reader }: { sources: Source[]; reader: boolean }) {
  return (
    <DropZone disabled={reader}>
      {sources.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No files yet. Attach documents and pictures from Add, or drop them here.
        </p>
      ) : (
        <FileList
          files={sources.map((s) => {
            const [kind = "File", ...rest] = originOf(s).split(" · ");
            return {
              id: s.id,
              title: s.title,
              kind,
              ...(s.description ? { description: s.description } : {}),
              line: `${[kind, ...rest, formatBytes(s.file ? s.file.bytes : s.bytes)].join(", ")}. Added ${formatDate(s.updated_at)}.`,
              ...(s.status === "processing" || s.status === "failed"
                ? { status: { label: statusOf(s), failed: s.status === "failed" } }
                : {}),
              href: sourceHref(s.id),
            };
          })}
        />
      )}
    </DropZone>
  );
}
