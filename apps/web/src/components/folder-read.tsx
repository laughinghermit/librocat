import { ConceptBody } from "@/components/concept-body";
import { ErrorAlert } from "@/components/error-alert";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { byOf, type FolderParams } from "@/components/folder-pane";
import { FolderView } from "@/components/folder-view";
import { LocalDate } from "@/components/local-date";
import { ButtonLink } from "@/components/nav-button-link";
import { NavLink } from "@/components/ui/nav-link";
import { CONCEPTS, folderHref, readOrder } from "@/lib/explorer";
import { conceptHref, getFolder } from "@/lib/librocat";
import { link } from "@/lib/utils";

/** A section's anchor, from its concept's id. */
const anchorOf = (id: string) => `c-${id.replace(/[^a-zA-Z0-9_-]+/g, "-")}`;

/**
 * A Concepts folder read as one page (`?view=read`): its name and what
 * it's for, a short contents list, then each of its own concepts as a
 * section (its title, to the concept; its body; who changed it and when),
 * and the folders inside it as links at the end. By title, a "Start here"
 * first; a short page of concepts at a time, "Next" going on with the
 * document. One counted call (convex/explorer.ts folder, `bodies`). It
 * prints as the document alone.
 */
export async function FolderRead({ path, params }: { path: string; params: FolderParams }) {
  const top: Crumb = { label: "Concepts", href: path ? CONCEPTS : undefined };
  const { data, error } = await getFolder(path, "name", params.after, true);
  if (!data) {
    return (
      <Pane crumbs={[top]}>
        <div className="pt-4">
          <ErrorAlert>{error ?? "This folder couldn't be read."}</ErrorAlert>
        </div>
      </Pane>
    );
  }
  const crumbs: Crumb[] = [
    top,
    ...data.crumbs.map((c) => ({
      label: c.name,
      href: c.path === path ? undefined : folderHref(c.path),
    })),
  ];
  const base = folderHref(path);
  const read = `${base}?view=read`;
  const files = readOrder(data.files);
  const name = data.name || "Concepts";
  return (
    <Pane
      file
      crumbs={crumbs}
      actions={
        <FolderView
          library={data.library}
          name={name}
          list={`${base}?view=list`}
          read={read}
          view="read"
          chosen
        />
      }
    >
      <article className="flex flex-col gap-8 pt-6 pb-6">
        {!params.after && (
          <header className="flex flex-col gap-2">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">{name}</h1>
            {data.about && <p className="text-sm text-muted-foreground">{data.about}</p>}
          </header>
        )}
        {files.length === 0 ? (
          <PaneLine>No concepts in this folder itself.</PaneLine>
        ) : (
          <>
            <nav aria-label="Contents" className="print:hidden">
              <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
                {files.map((c) => (
                  <li key={c.id}>
                    <NavLink href={`#${anchorOf(c.id)}`} prefetch={false} className={link}>
                      {c.title}
                    </NavLink>
                  </li>
                ))}
              </ol>
            </nav>
            {files.map((c) => (
              <section key={c.id} id={anchorOf(c.id)} className="flex scroll-mt-4 flex-col gap-3">
                <h2 className="font-heading text-lg font-semibold tracking-tight">
                  <NavLink
                    href={conceptHref(c.id)}
                    prefetch={false}
                    className="underline-offset-4 hover:underline"
                  >
                    {c.title}
                  </NavLink>
                </h2>
                {(c.body ?? "").trim() ? (
                  <ConceptBody id={c.id} body={c.body ?? ""} />
                ) : (
                  <p className="text-sm text-muted-foreground">This concept is empty.</p>
                )}
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  {c.needs && (
                    <span
                      role="img"
                      aria-label="Something waits on it"
                      className="size-1.5 rounded-full bg-primary"
                    />
                  )}
                  <span>
                    Changed <LocalDate at={c.updatedAt} />
                    {byOf(c) ? ` by ${byOf(c)}` : ""}
                  </span>
                </p>
              </section>
            ))}
          </>
        )}
        {data.cursor && (
          <div className="print:hidden">
            <ButtonLink
              variant="outline"
              size="sm"
              prefetch={false}
              href={`${read}&after=${encodeURIComponent(data.cursor)}`}
            >
              Next
            </ButtonLink>
          </div>
        )}
        {!data.cursor && data.folders.length > 0 && (
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <span className="text-xs font-medium text-muted-foreground">In this folder</span>
            {data.folders.map((f) => (
              <span key={f.path} className="flex items-baseline gap-1.5">
                <NavLink href={`${folderHref(f.path)}?view=read`} prefetch={false} className={link}>
                  {f.name}
                </NavLink>
                <span className="text-xs text-muted-foreground tabular-nums">{f.total}</span>
              </span>
            ))}
          </p>
        )}
      </article>
    </Pane>
  );
}
