import { Search } from "lucide-react";
import { AskLibro } from "@/components/ask-button";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow, ListRows } from "@/components/explorer-list";
import { Pane, PaneLine } from "@/components/explorer-pane";
import { Stamp } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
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
export async function SearchPane({
  q,
  ask,
  offset = 0,
}: {
  q: string;
  ask: boolean;
  /** The person's minutes east of UTC, for a question about "today" or "last week". */
  offset?: number;
}) {
  const crumbs = [{ label: "Search" }, { label: `“${q}”` }];
  if (!q) {
    return (
      <Pane crumbs={[{ label: "Search" }]}>
        <PaneLine icon={<Search />}>
          Type what you're looking for in the bar above, and press Enter.
        </PaneLine>
      </Pane>
    );
  }
  let found: Found[];
  let asked: Asked | null = null;
  if (ask) {
    asked = await askLibro(q, offset);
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
        !asked?.answer &&
        (!asked || asked.kind === "answer") && (
          <PaneLine icon={<Search />}>
            {ask
              ? "No other concept has these words."
              : "No concept has these words. Ask Libro to read for an answer, or try fewer words."}
          </PaneLine>
        )
      ) : (
        <ExplorerList
          head={[{ label: ask ? "Also relevant" : "Name" }, { label: "Where", kind: "wide" }]}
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
 * agent to write. A question about the library itself (what changed, what
 * waits, where something is, how much there is) is answered from its
 * records instead (convex/librarian.ts): what Libro understood, in one
 * gray line, then a list, a place to open, a few counts, or a hint. Libro
 * not asked (no credit left, or it couldn't be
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
      {r.understood.line && <p className={quietLine}>Libro understood: {r.understood.line}</p>}
      {r.kind === "list" && r.list ? (
        <LibroList list={r.list} />
      ) : r.kind === "place" && r.place ? (
        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href={r.place.link} size="sm" prefetch={false}>
            Open {r.place.title}
          </ButtonLink>
          {r.place.dir && <span className={quietLine}>in {r.place.dir}</span>}
        </div>
      ) : r.kind === "stats" && r.stats ? (
        <div className="flex max-w-reading flex-col gap-1">
          <p className="text-sm font-medium">{r.stats.title}</p>
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 text-sm">
            {r.stats.facts.map((f) => (
              <div key={f.label} className="col-span-full grid grid-cols-subgrid border-b py-2">
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className="text-right tabular-nums">
                  {f.link ? (
                    <NavLink href={f.link} prefetch={false} className={link}>
                      {typeof f.value === "number" ? f.value.toLocaleString("en-US") : f.value}
                    </NavLink>
                  ) : typeof f.value === "number" ? (
                    f.value.toLocaleString("en-US")
                  ) : (
                    f.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : r.kind === "none" ? (
        <p className="max-w-reading text-sm">
          {r.hint ?? "Libro couldn't tell what this asks. Try it another way."}
        </p>
      ) : a ? (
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

type Listed = NonNullable<Asked["list"]>;

/**
 * A librarian's list (convex/librarian.ts): the same rows as any folder's,
 * each with why it's here as its muted line, and a link to the place that
 * lists them all.
 */
function LibroList({ list }: { list: Listed }) {
  const rows = list.rows.map(
    (row, i): ListRow => ({
      key: `${row.link}:${i}`,
      href: row.link,
      id: row.id ?? row.source ?? row.path ?? row.title,
      icon: row.id ? "concept" : row.source ? "file" : "folder",
      name: row.title,
      line: row.why ?? "",
      cells: [
        row.updatedAt ? <Stamp key="at" at={row.updatedAt} /> : "",
        [row.by, row.client].filter(Boolean).join(", "),
      ],
    }),
  );
  return (
    <div className="flex flex-col gap-2">
      {rows.length === 0 ? (
        <p className="text-sm">{list.title}: nothing.</p>
      ) : (
        <ListRows
          head={[
            { label: list.title },
            { label: "Changed", kind: "date" },
            { label: "By", kind: "who" },
          ]}
          rows={rows}
        />
      )}
      <p className={quietLine}>
        <NavLink href={list.link} prefetch={false} className={link}>
          {list.more || list.total > rows.length
            ? `See all ${list.total.toLocaleString("en-US")}`
            : "Open this list"}
        </NavLink>
      </p>
    </div>
  );
}
