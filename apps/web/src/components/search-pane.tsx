import { AskLibro } from "@/components/ask-button";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { Pane, PaneLine } from "@/components/explorer-pane";
import { GridLink } from "@/components/ui/grid";
import { NavLink } from "@/components/ui/nav-link";
import { folderHref, searchHref } from "@/lib/explorer";
import { type Asked, askLibro, conceptHref, searchLibrary } from "@/lib/librocat";
import { entryLink, link } from "@/lib/utils";

/** A found concept, however it was found: only what every result has is required. */
type Found = {
  id: string;
  title?: string | null;
  dir?: string;
};

const rowOf = (c: Found): ListRow => ({
  key: c.id,
  href: conceptHref(c.id),
  id: c.id,
  icon: "concept",
  name: c.title || c.id,
  cells: [
    c.dir ? (
      <GridLink key="dir" href={folderHref(c.dir)}>
        {c.dir}
      </GridLink>
    ) : (
      ""
    ),
  ],
});

/**
 * What a search found (`/dashboard/search?q=`): the concepts whose words
 * match, each with its folder, in one counted call that costs no credit.
 * "Ask Libro" asks the same words as a question (`&ask=1`: one call, one
 * credit) and shows its answer over the rows, which that call brings too.
 */
export async function SearchPane({ q, ask }: { q: string; ask: boolean }) {
  const crumbs = [{ label: "Search" }, { label: `“${q}”` }];
  if (!q) {
    return (
      <Pane crumbs={[{ label: "Search" }]}>
        <PaneLine>Type what you're looking for in the bar above, and press Enter.</PaneLine>
      </Pane>
    );
  }
  let found: Found[];
  let asked: Asked | null = null;
  if (ask) {
    asked = await askLibro(q);
    found = (asked?.results ?? []).filter((r) => r.id !== asked?.answer?.id);
  } else {
    const { data, error } = await searchLibrary(q);
    if (!data) {
      return (
        <Pane crumbs={crumbs}>
          <div className="pt-4">
            <ErrorAlert>{error ?? "The search couldn't be run."}</ErrorAlert>
          </div>
        </Pane>
      );
    }
    found = data.concepts;
  }
  const base = searchHref(q, ask);
  return (
    <Pane crumbs={crumbs} actions={ask ? undefined : <AskLibro q={q} />}>
      {ask && <LibroAnswer asked={asked} />}
      {found.length === 0 ? (
        !asked?.answer && (
          <PaneLine>
            {ask
              ? "No other concept has these words."
              : "No concept has these words. Ask Libro to read for an answer, or try fewer words."}
          </PaneLine>
        )
      ) : (
        <ExplorerList
          columns="search"
          head={[{ label: ask ? "Also relevant" : "Name" }, { label: "Where" }]}
          rows={found.map(rowOf)}
          base={base}
        />
      )}
    </Pane>
  );
}

const quietLine = "text-sm text-muted-foreground";

const others = (list: { id: string; title: string }[]) =>
  list.map((o, i) => (
    <span key={o.id}>
      {i > 0 && ", "}
      <NavLink href={conceptHref(o.id)} prefetch={false} className={link}>
        {o.title}
      </NavLink>
    </span>
  ));

/**
 * Libro's answer, set apart from the rows under it on a quiet surface: the
 * concept that answers (its title opens it), the passage that does, quoted
 * as the concept has it, and how sure Libro is, with the next likeliest as
 * quiet links. No answer: one line says so, and that it's noted for an
 * agent to write. Libro not asked (no credit left, or it couldn't be
 * reached): one quiet line, and the word matches stand.
 */
function LibroAnswer({ asked: r }: { asked: Asked | null }) {
  if (!r || r.fallback === "libro_unavailable") {
    return (
      <p className={`${quietLine} py-3`}>
        Libro couldn't be asked just now. These are the word matches.
      </p>
    );
  }
  if (r.fallback === "no_credits") {
    return (
      <p className={`${quietLine} py-3`}>
        No Libro credits left this month, so these are the word matches.{" "}
        <NavLink href="/dashboard/billing" prefetch={false} className={link}>
          Billing
        </NavLink>
      </p>
    );
  }
  if (r.fallback) {
    return (
      <p className={`${quietLine} py-3`}>Libro didn't read this one. These are the word matches.</p>
    );
  }
  const a = r.answer;
  return (
    <section
      aria-labelledby="libro-answer"
      className="my-3 flex shrink-0 flex-col gap-2 rounded-lg bg-muted/40 p-4"
    >
      <h2 id="libro-answer" className="text-sm font-medium text-muted-foreground">
        Libro's answer
      </h2>
      {a ? (
        <div className="flex max-w-reading flex-col gap-2">
          <p className="type-entry">
            <NavLink href={conceptHref(a.id)} prefetch={false} className={entryLink}>
              {a.title}
            </NavLink>
          </p>
          <blockquote className="line-clamp-6 border-l-2 pl-4 text-sm whitespace-pre-line">
            {a.passage}
          </blockquote>
          <p className={quietLine}>
            {a.sure}
            {a.stale && ", past its review date"}
            {r.runners_up.length > 0 && <>. See also: {others(r.runners_up)}</>}
          </p>
        </div>
      ) : (
        <div className="flex max-w-reading flex-col gap-1">
          <p className="text-sm">Nothing answers this yet. Libro noted it for an agent to write.</p>
          {r.maybe.length > 0 && <p className={quietLine}>These may be close: {others(r.maybe)}</p>}
        </div>
      )}
    </section>
  );
}
