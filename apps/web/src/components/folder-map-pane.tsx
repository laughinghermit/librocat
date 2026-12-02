import { ErrorAlert } from "@/components/error-alert";
import { PaneLine } from "@/components/explorer-pane";
import { FolderMap } from "@/components/ui/folder-map";
import { NavLink } from "@/components/ui/nav-link";
import { counted, folderHref, folderLabel, mapLayout } from "@/lib/explorer";
import { getMap } from "@/lib/librocat";

/**
 * Concepts' other view: the library's top folders and what links them, in
 * one counted call (convex/explorer.ts map). A phone, with no room for a
 * drawing, lists each folder with what it's connected to.
 */
export async function FolderMapPane() {
  const { data, error } = await getMap();
  if (!data) return <ErrorAlert>{error ?? "The map couldn't be read."}</ErrorAlert>;
  if (data.nodes.length === 0) return <PaneLine>No folders to map yet.</PaneLine>;
  const linked = (path: string) =>
    data.edges
      .filter((e) => e.from === path || e.to === path)
      .map((e) => ({ path: e.from === path ? e.to : e.from, count: e.count }))
      .sort((a, b) => b.count - a.count);
  const folders = mapLayout(data.nodes, data.edges).map((f) => {
    const to = linked(f.path);
    return {
      ...f,
      name: f.path,
      href: folderHref(f.path),
      about: data.nodes.find((n) => n.path === f.path)?.about ?? undefined,
      label: `${folderLabel(f.path, f.total)}${
        to.length ? `, connected to ${to.map((t) => `${t.path} (${t.count})`).join(", ")}` : ""
      }`,
    };
  });
  return (
    <>
      <div className="flex min-h-0 flex-1 items-center justify-center py-4 max-md:hidden">
        <FolderMap folders={folders} edges={data.edges} />
      </div>
      <ul className="flex flex-col md:hidden">
        {data.nodes.map((n) => {
          const to = linked(n.path);
          return (
            <li key={n.path} className="flex min-h-14 flex-col justify-center border-b px-2 py-2">
              <p className="flex items-center gap-2 text-sm">
                <NavLink
                  href={folderHref(n.path)}
                  prefetch={false}
                  className="hit-area font-medium underline-offset-4 outline-none hover:underline"
                >
                  {n.name}
                </NavLink>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {counted(n.total, "concept")}
                </span>
              </p>
              <p className="truncate text-xs/5 text-muted-foreground">
                {to.length
                  ? `Connected to ${to.map((t) => t.path).join(", ")}`
                  : "No links to other folders"}
              </p>
            </li>
          );
        })}
      </ul>
      {data.capped && (
        <p className="pt-2 text-xs text-muted-foreground">
          The largest folders and their strongest links; the rest are in the list.
        </p>
      )}
    </>
  );
}
