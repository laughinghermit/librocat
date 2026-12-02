// Its rows open concepts and versions in place: their client parts load with the page.
import "@/components/in-place-views";
import { AlertTriangle, Info } from "lucide-react";
import { redirect } from "next/navigation";
import { AskedRows, AskProvider, LibroAnswer, UnlessAsked } from "@/components/ask-libro";
import { AttachProvider, DropZone } from "@/components/attach-files";
import { LogoMark } from "@/components/brand";
import { ConceptList } from "@/components/concept-list";
import { ConnectButton } from "@/components/connect-panel";
import { DoneToast } from "@/components/done-toast";
import { ErrorAlert } from "@/components/error-alert";
import { FileList, type FileRow, FilesToolbar } from "@/components/file-list";
import { LibraryAdd } from "@/components/library-add";
import { HistoryTab } from "@/components/library-history";
import { FirstConcept, Models, NeedsYou } from "@/components/library-status";
import {
  LibraryNav,
  LibraryPanel,
  type LibraryTab,
  LibraryTabs,
  ListSearch,
} from "@/components/library-tabs";
import { ConceptsToolbar } from "@/components/library-toolbar";
import { ButtonLink } from "@/components/nav-button-link";
import { PageBody, PageHeader } from "@/components/page-header";
import { RefreshWhile } from "@/components/refresh-while";
import { CatalogViews, ShelfCrumb, ShelfList } from "@/components/shelf-list";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyLine,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { NavLink } from "@/components/ui/nav-link";
import { dateRange, parseDate } from "@/lib/dates";
import { conceptKinds } from "@/lib/filters";
import { planLine } from "@/lib/home";
import { CONCEPTS, FILES, HISTORY, REVIEW } from "@/lib/hrefs";
import {
  conceptHref,
  getLibrary,
  getLibraryHistory,
  getMe,
  type Library,
  type LibraryFilters,
  mcpUrl,
  originOf,
  sourceHref,
} from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { selfHost } from "@/lib/self-host";
import { cn, formatBytes, quiet, stillReading } from "@/lib/utils";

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

/** What a decision in Needs you failed on, from `?libro=` (dashboard/libro/actions.ts). */
const DECISION_ERRORS: Record<string, string> = {
  decision: "That decision couldn't be saved. Please try again.",
  date: "Pick a review date after today.",
};

const n = (x: number) => x.toLocaleString("en-US");

/** What the Library's addresses carry. */
export type LibraryParams = LibraryFilters & {
  error?: string;
  tab?: string;
  libro?: string;
  /** Who, as Files, Needs you and History filter it on the page (lib/filters.ts). */
  who?: string;
  /** History's next read, and the page it starts at. */
  hafter?: string;
  hfrom?: string;
};

/**
 * `/dashboard` (`landing`) and `/dashboard/concepts`: the tab the address
 * names (`?tab=files`, `?tab=concepts`; `/dashboard/concepts` is Concepts),
 * or, at `/dashboard` with none named, the one the screen picks.
 */
export async function libraryPage(params: LibraryParams, landing: boolean) {
  await requireSession();
  const { error, tab, libro, q, kind, type, who, tag, shelf, after, from, sort, hafter, hfrom } =
    params;
  const { view, when, since, until, tz } = params;
  // Needs you was this page's tab (the weekly email linked it): it's its own address.
  if (tab === "review") {
    const keep = new URLSearchParams(
      Object.entries({ libro, kind, who, shelf, sort }).filter((e): e is [string, string] =>
        Boolean(e[1]),
      ),
    );
    redirect(`${REVIEW}${keep.size ? `?${keep}` : ""}`);
  }
  const named: LibraryTab | undefined =
    tab === "files"
      ? "files"
      : tab === "history"
        ? "history"
        : tab === "concepts" || !landing
          ? "concepts"
          : undefined;
  // Concepts' kinds (Notes, Decisions; an old `?type=Decision` is one), its
  // who, its date and its view, and only Concepts': Files' and History's
  // filter their own rows on the page, under the same names.
  const theirs = named === "files" || named === "history";
  const kinds = theirs ? undefined : conceptKinds({ kind, type }).join(",") || undefined;
  const date = { when, since, until, tz };
  return (
    <LibraryScreen
      filters={{
        q,
        kind: kinds,
        tag,
        shelf,
        after,
        from,
        sort,
        ...(theirs ? {} : { who, view, ...date }),
      }}
      error={error}
      tab={named}
      decision={libro}
      history={{
        after: hafter,
        from: hfrom,
        // History's Date is the server's to range over.
        ...(named === "history"
          ? dateRange(parseDate((key) => date[key as keyof typeof date]))
          : {}),
      }}
    />
  );
}

/**
 * The dashboard's main screen, the Library, top to bottom: its title with
 * Connect an agent (the one filled button) and a quiet Add; one row of
 * three tabs, each with its count: Needs you (what waits for the person
 * to decide, its count green while something does; what an agent does
 * first is one quiet line under it), Concepts (the timeline, newest
 * first under day and month headings, a row opening in place), and Files;
 * each tab its own search and Filter over one list with page numbers; and
 * one line on the plan. `/dashboard` opens on Needs you while something
 * waits for the person, else on Concepts; `tab` is the tab an address
 * names. A new library has no tabs: one sentence, and its first step.
 *
 * One counted call (convex/dashboard.ts library, with what needs the
 * person) brings all three tabs, so switching tabs asks nothing; who you
 * are, the layout read already.
 */
export async function LibraryScreen({
  filters,
  tab,
  decision,
  error: saveError,
  history,
}: {
  filters: LibraryFilters;
  /** The tab the address names; none: `/dashboard`, which picks one. */
  tab?: LibraryTab;
  /** What went wrong deciding in Needs you. */
  decision?: string;
  /** What went wrong saving a link or deleting a file. */
  error?: string;
  /** History's read, when the address names that tab: from its start, or `after`, over its date. */
  history?: { after?: string; from?: string; since?: number; until?: number };
}) {
  const { after, from: fromParam, ...rest } = filters;
  const { view, tz: _tz, sort: _sort, q, shelf, ...narrows } = rest;
  // What narrows the concepts: a filter (not the order, nor the view).
  const narrowed = Object.values(narrows).some(Boolean);
  const filtering = narrowed || Boolean(q || shelf || rest.sort);
  // Concepts opens on its shelves: nothing searched, filtered or opened, and Recent not asked for.
  const browsing = !narrowed && !q && !shelf && !after && view !== "recent";
  // History reads its own rows (its own call) only when the address names it; else when it's opened.
  const [{ data, error }, { data: me }, remote, changes] = await Promise.all([
    getLibrary(filters, { review: true, shelves: browsing }),
    getMe(),
    mcpUrl(),
    tab === "history"
      ? getLibraryHistory(history?.after ?? null, filters.sort === "oldest" ? "oldest" : "newest", {
          ...(history?.since === undefined ? {} : { since: history.since }),
          ...(history?.until === undefined ? {} : { until: history.until }),
        })
      : null,
  ]);
  const historyFrom = history?.after ? Math.max(1, Math.floor(Number(history.from)) || 1) : 1;
  const ws = me?.workspace ?? null;
  // A Reader (and their agents) only read: no adding, no deciding.
  const reader = ws?.role === "reader";
  const items = data?.concepts ?? [];
  // The shelves to browse by: a library with one shelf or none opens on its concepts (the same call brought them).
  const shelves = browsing && (data?.shelves?.shelves.length ?? 0) > 1 ? data?.shelves : null;
  // The two views are offered where there are shelves: on them, and on Recent, which only they lead to.
  const views = shelves ? "shelves" : view === "recent" && !q && !shelf ? "recent" : null;
  const next = data?.cursor ?? null;
  // The page this read's rows start at: the Library numbers its pages across reads.
  const from = after ? Math.max(1, Math.floor(Number(fromParam)) || 1) : 1;
  const keep = new URLSearchParams(
    Object.entries({ ...rest, ...(after ? { after, from: String(from) } : {}) }).filter(
      (e): e is [string, string] => Boolean(e[1]),
    ),
  );
  const kept = keep.size > 0 ? `?${keep}` : "";
  const listHref = `${CONCEPTS}${kept}`;
  const status = data?.status ?? null;
  // The concepts the list shows: not the thesaurus, librocat's own (Libro
  // keeps it), which the list and the type filters leave out too.
  const conceptTotal = status ? status.concepts - (status.by_type.Thesaurus ?? 0) : 0;
  const fileTotal = Math.max(status?.sources.count ?? 0, data?.sources.length ?? 0);
  const review = data?.review ?? null;
  // What waits for the person to decide (Needs you's count), and everything
  // on the tab, what an agent does first too (convex/routing.ts).
  const waiting = review ? review.shelf.filter((p) => p.route === "person").length : 0;
  const queued = review
    ? review.shelf.length + review.questions.gaps.length + review.waiting.length
    : 0;
  // Whether an agent is connected (null: not read, an older reply): what waits for one says so.
  const connected = data?.agentConnected !== false;
  // Files but no concept yet: Concepts' first step.
  const noConcepts = Boolean(status && conceptTotal === 0 && !filtering);
  // A new library: no tabs, its first step instead (unless something waits, or it's Needs you's page).
  const empty = Boolean(noConcepts && !data?.sources.length && queued === 0 && tab !== "needs");
  // Before any agent: Connect an agent is the screen's one step, in its body.
  const noAgent = empty && data?.agentConnected === false;
  // `/dashboard`: Needs you while something waits for this person to decide, else Concepts.
  const landing: LibraryTab =
    tab ?? (!reader && waiting > 0 && !filtering && !after ? "needs" : "concepts");
  const plan = !selfHost && ws ? planLine(ws) : null;
  const sorted = rest.sort === "oldest" ? "sort=oldest" : "";
  const hrefs: Record<LibraryTab, string> = {
    needs: `${REVIEW}${sorted ? `?${sorted}` : ""}`,
    concepts: listHref,
    files: `${FILES}${sorted ? `&${sorted}` : ""}`,
    history: `${HISTORY}${sorted ? `&${sorted}` : ""}`,
  };
  /** Every filter off, for a shelf's "Clear filters": the shelf stays. */
  const cleared = Object.fromEntries(Object.keys(narrows).map((k) => [k, undefined]));
  const pageHref = (more: LibraryFilters) => {
    const q = new URLSearchParams(
      Object.entries({ ...rest, ...more }).filter((e): e is [string, string] => Boolean(e[1])),
    );
    return `${CONCEPTS}${q.size ? `?${q}` : ""}`;
  };
  // The next read; the list numbers its pages on from these (Paged `moreFrom`).
  const moreHref = next ? pageHref({ after: next }) : null;

  const concepts = (
    <>
      {data?.capped && (
        <p className="text-sm text-muted-foreground">
          The {data.concepts.length} best matches. Add a word or a filter to narrow it.
        </p>
      )}
      <DropZone disabled={reader}>
        {noConcepts ? (
          <FirstConcept reader={reader} connected={connected} />
        ) : shelves ? (
          <ShelfList
            shelves={shelves.shelves}
            more={shelves.total > shelves.shelves.length}
            needs={reader ? {} : (data?.shelf_needs ?? {})}
          />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-start gap-inner">
            <EmptyLine>
              {next
                ? "None here yet: more concepts are further back."
                : shelf && !narrowed && !q
                  ? "This shelf is empty."
                  : "Nothing matches."}
            </EmptyLine>
            <div className="flex gap-2">
              {moreHref && (
                <ButtonLink href={moreHref} variant="outline" size="sm" prefetch={false}>
                  Look further
                </ButtonLink>
              )}
              {(narrowed || q) && (
                <ButtonLink
                  href={shelf ? pageHref({ q: undefined, ...cleared }) : CONCEPTS}
                  variant="ghost"
                  size="sm"
                  prefetch={false}
                >
                  Clear filters
                </ButtonLink>
              )}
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
            }))}
            listHref={listHref}
            more={moreHref}
            offset={from - 1}
            first={from > 1 ? pageHref({}) : undefined}
            // Recent, with nothing narrowing it, may keep its day headings.
            headings={!narrowed && !q && !shelf}
          />
        )}
      </DropZone>
    </>
  );

  return (
    <AttachProvider>
      <LibraryTabs landing={landing} hrefs={hrefs}>
        <PageHeader
          title="Library"
          nav={
            data &&
            !empty && (
              <LibraryNav
                hrefs={hrefs}
                counts={{ needs: n(waiting), concepts: n(conceptTotal), files: n(fileTotal) }}
                waiting={waiting > 0 && !reader}
              />
            )
          }
        >
          {data && !reader && <LibraryAdd canSaveLinks={data.canSaveLinks} />}
          {!noAgent && <ConnectButton remote={remote} />}
        </PageHeader>
        <DoneToast messages={DONE} />
        <RefreshWhile active={(data?.sources ?? []).some(stillReading)} />
        <PageBody>
          {/* One alert slot: what went wrong, else a Reader's word (said here only). */}
          {saveError || error ? (
            <ErrorAlert>{saveError ?? error}</ErrorAlert>
          ) : reader ? (
            <Alert>
              <Info />
              <AlertDescription>
                You can read this library. Its admins can make you an Editor, so your agents can add
                to it.
              </AlertDescription>
            </Alert>
          ) : null}
          {data &&
            (empty ? (
              <DropZone disabled={reader}>
                {noAgent ? (
                  // A new library's first screen: the mark, one sentence, the one step.
                  <Empty size="page">
                    <EmptyHeader>
                      <EmptyMedia>
                        <LogoMark className="size-12" />
                      </EmptyMedia>
                      <EmptyTitle>Connect your first agent</EmptyTitle>
                      <EmptyDescription>
                        What it saves here, every agent you connect can search.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <ConnectButton remote={remote} />
                    </EmptyContent>
                  </Empty>
                ) : (
                  <FirstConcept reader={reader} connected={connected} page />
                )}
              </DropZone>
            ) : (
              <>
                <LibraryPanel tab="needs">
                  <ListSearch tab="needs">
                    {decision && (
                      <Alert variant="destructive">
                        <AlertTriangle />
                        <AlertDescription>
                          {DECISION_ERRORS[decision] ?? "Something went wrong. Please try again."}
                        </AlertDescription>
                      </Alert>
                    )}
                    {review && (
                      <NeedsYou
                        review={review}
                        back={REVIEW}
                        readOnly={reader}
                        admin={ws?.admin ?? false}
                        approvals={ws?.approvals ?? false}
                        oldest={rest.sort === "oldest"}
                        connected={connected}
                      />
                    )}
                  </ListSearch>
                </LibraryPanel>
                <LibraryPanel tab="concepts">
                  <ListSearch tab="concepts">
                    <AskProvider>
                      <div className="flex flex-col gap-inner">
                        <ConceptsToolbar
                          types={data.types}
                          tags={data.tags}
                          people={data.people ?? []}
                          shelved={views !== null}
                        />
                        {views ? (
                          <UnlessAsked>
                            <CatalogViews view={views} sort={rest.sort} />
                          </UnlessAsked>
                        ) : (
                          shelf &&
                          !q && (
                            <UnlessAsked>
                              <ShelfCrumb shelf={shelf} />
                            </UnlessAsked>
                          )
                        )}
                        <LibroAnswer />
                      </div>
                      <AskedRows>{concepts}</AskedRows>
                    </AskProvider>
                  </ListSearch>
                </LibraryPanel>
                <LibraryPanel tab="files">
                  <ListSearch tab="files">
                    <FilesToolbar files={fileRows(data.sources)} />
                    <Files
                      sources={data.sources}
                      counts={data.source_counts ?? {}}
                      reader={reader}
                    />
                  </ListSearch>
                </LibraryPanel>
                <LibraryPanel tab="history">
                  <ListSearch tab="history">
                    {changes?.error ? (
                      <Alert variant="destructive">
                        <AlertTriangle />
                        <AlertDescription>{changes.error}</AlertDescription>
                      </Alert>
                    ) : (
                      <HistoryTab
                        key={rest.sort ?? ""}
                        initial={changes?.data ?? undefined}
                        offset={historyFrom - 1}
                        first={historyFrom > 1 ? HISTORY : undefined}
                      />
                    )}
                  </ListSearch>
                </LibraryPanel>
              </>
            ))}
          {status?.models && <Models models={status.models} />}
          {/* The plan's numbers are Billing's: here only the one quiet line when a limit is near. */}
          {plan?.near && (
            <NavLink
              href="/dashboard/billing"
              prefetch={false}
              className={cn(quiet, "self-start text-destructive tabular-nums")}
            >
              {plan.text}
            </NavLink>
          )}
        </PageBody>
      </LibraryTabs>
    </AttachProvider>
  );
}

/**
 * The library's files, newest first: each its kind and one line, opening
 * its own page. No files yet: where to add them.
 */
function Files({
  sources,
  counts,
  reader,
}: {
  sources: Source[];
  /** The library's files by kind, all of them (the groups' counts). */
  counts: Record<string, number>;
  reader: boolean;
}) {
  return (
    <DropZone disabled={reader}>
      {sources.length === 0 ? (
        <EmptyLine>
          No files yet. Attach documents and pictures from Add, or drop them here.
        </EmptyLine>
      ) : (
        <FileList files={fileRows(sources)} counts={counts} />
      )}
    </DropZone>
  );
}

/** Files' rows, for its list and its Filter alike. */
function fileRows(sources: Source[]): FileRow[] {
  return sources.map((s) => {
    const [kind = "File", ...rest] = originOf(s).split(" · ");
    return {
      id: s.id,
      title: s.title,
      kind,
      group: s.kind || "other",
      ...(s.description ? { description: s.description } : {}),
      line: [kind, ...rest, formatBytes(s.file ? s.file.bytes : s.bytes)].join(", "),
      who: s.by ?? null,
      at: s.updated_at,
      ...(s.status === "processing" || s.status === "failed"
        ? { status: { label: statusOf(s), failed: s.status === "failed" } }
        : {}),
      href: sourceHref(s.id),
    };
  });
}
