import { Folder, Library } from "lucide-react";
import { notFound } from "next/navigation";
import { conceptPage } from "@/components/concept-view";
import { ConnectButton } from "@/components/connect-panel";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { FolderRead } from "@/components/folder-read";
import { FolderView } from "@/components/folder-view";
import { Stamp } from "@/components/local-date";
import { RequestChange } from "@/components/request-change";
import { RowDocument } from "@/components/row-document";
import { Badge } from "@/components/ui/badge";
import { GridLink } from "@/components/ui/grid";
import {
  CONCEPTS,
  counted,
  folderHref,
  folderLabel,
  needsMark,
  openHref,
  orderOf,
  sortOf,
  withOrder,
} from "@/lib/explorer";
import { conceptHref, getFolder, getTree, mcpUrl } from "@/lib/librocat";
import { folderKids } from "@/lib/tree-nodes";

/** What a folder's address carries. */
export type FolderParams = {
  sort?: string;
  after?: string;
  from?: string;
  view?: string;
  /** The concept whose row is open (lib/explorer.ts openHref). */
  open?: string;
};

/** Only a status worth a glance gets a badge: a stable concept needs none. */
export const STATUS_LABEL: Record<string, string> = { draft: "Draft", deprecated: "Retired" };

/** Who a row is by: "Maya, Claude Code". */
export const byOf = (r: { by: { name: string | null }; client: string | null }) =>
  [r.by.name, r.client].filter(Boolean).join(", ");

/** What to tell an agent first, while none is connected. */
const FIRST_PROMPT =
  "Save to librocat how we deploy: the steps, who approves, and how to roll back.";
const READER_PROMPT = "Search librocat for how we deploy.";

/**
 * A folder of Concepts, the root too: its folders first (two lines each:
 * the name, and what the folder is for), then its concepts, newest first
 * or as a column's name orders them; what it is connected to on the last
 * line. One counted call (convex/explorer.ts folder).
 */
export async function FolderPane({ path, params }: { path: string; params: FolderParams }) {
  if (params.view === "read") return <FolderRead path={path} params={params} />;
  const base = folderHref(path);
  const top: Crumb = { label: "Concepts", href: path ? CONCEPTS : undefined };
  const order = orderOf(params.sort);
  const { data, error } = await getFolder(path, order, params.after);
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
  const sorted = withOrder(base, order);
  // The tree lists a folder's newest files: this call read them when it's in that order, from the top.
  // A row open by the address is the tree's selected file, in this folder.
  const selected = params.open
    ? { value: `concept:${params.open}`, parent: path ? `concepts/${path}` : "concepts" }
    : undefined;
  const here =
    order === "newest" && !params.after
      ? { ...selected, kids: folderKids(path, data.folders, data.files, data.count) }
      : selected;
  const folders: ListRow[] = params.after
    ? []
    : data.folders.map((f) => ({
        key: `folder:${f.path}`,
        href: folderHref(f.path),
        id: f.path,
        icon: "folder",
        name: f.name,
        label: folderLabel(f.name, f.total),
        line: f.line,
        mark: needsMark(f.needs, true),
        cells: [String(f.total), f.updatedAt ? <Stamp key="at" at={f.updatedAt} /> : "", ""],
      }));
  // The address as it is, for a row to add itself to (`?open=`).
  const at = `${sorted}${
    params.after
      ? `${sorted.includes("?") ? "&" : "?"}after=${encodeURIComponent(params.after)}&from=${encodeURIComponent(params.from ?? "")}`
      : ""
  }`;
  // The address names a concept past this window of the folder (a link to a small one):
  // it leads the list, so its row is there to open.
  let lead: NonNullable<Awaited<ReturnType<typeof conceptPage>>["data"]>["concept"] = null;
  if (params.open && !data.files.some((c) => c.id === params.open)) {
    const page = await conceptPage(params.open);
    // No such concept (an old link, a deleted one): the dashboard says so.
    if (!page.error && !page.data?.concept) notFound();
    lead = page.data?.concept ?? null;
  }
  const listed = lead
    ? [
        {
          id: lead.id,
          title: lead.title || lead.id,
          description: lead.description ?? null,
          status: lead.status,
          needs: false,
          updatedAt: lead.updated_at ? Date.parse(String(lead.updated_at)) || 0 : 0,
          by: { name: null },
          client: null,
        },
        ...data.files,
      ]
    : data.files;
  const files: ListRow[] = listed.map((c) => ({
    expands: {
      open: openHref(at, c.id),
      spot: { value: `concept:${c.id}`, parent: path ? `concepts/${path}` : "concepts" },
    },
    key: c.id,
    href: conceptHref(c.id),
    id: c.id,
    icon: "concept",
    name: c.title,
    // Its gist under its title, as a folder has its scope note: none, no line.
    ...(c.description ? { line: c.description } : {}),
    mark: needsMark(c.needs ? 1 : 0, false),
    badge: STATUS_LABEL[c.status] ? (
      <Badge variant="outline">{STATUS_LABEL[c.status]}</Badge>
    ) : undefined,
    cells: ["", c.updatedAt ? <Stamp key="at" at={c.updatedAt} /> : "", byOf(c)],
  }));
  const opened =
    params.open && files.some((f) => f.key === params.open)
      ? { key: params.open, content: <RowDocument id={params.open} /> }
      : undefined;
  const rows = [...folders, ...files];
  if (rows.length === 0) {
    return (
      <Pane crumbs={crumbs} here={here}>
        {path ? <PaneLine icon={<Folder />}>This folder is empty.</PaneLine> : <FirstRun />}
      </Pane>
    );
  }
  // Editors and Admins may leave a note for agents on a folder.
  const role = (await getTree()).data?.role;
  const name = sortOf("name", order);
  const changed = sortOf("changed", order);
  return (
    <Pane
      crumbs={crumbs}
      actions={
        <>
          <FolderView
            name={data.name || "Concepts"}
            list={base}
            read={`${base}?view=read`}
            view="list"
          />
          {path && role !== undefined && role !== "reader" && (
            <RequestChange target={{ dir: path }} />
          )}
        </>
      }
      here={here}
    >
      <ExplorerList
        head={[
          { label: "Name", sort: { href: withOrder(base, name.next), direction: name.direction } },
          { label: "Items", kind: "count" },
          {
            label: "Changed",
            kind: "date",
            sort: { href: withOrder(base, changed.next), direction: changed.direction },
          },
          { label: "By", kind: "who" },
        ]}
        rows={rows}
        base={sorted}
        more={
          data.cursor
            ? `${sorted}${sorted.includes("?") ? "&" : "?"}after=${encodeURIComponent(data.cursor)}`
            : null
        }
        moreFrom="from"
        offset={params.after ? Math.max(0, Number(params.from) - 1 || 0) : 0}
        first={sorted}
        opened={opened}
        under={
          data.connected.length > 0 && (
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 pl-7.5 text-sm">
              <span className="text-xs font-medium text-muted-foreground">Connected to</span>
              {data.connected.map((c) => (
                <span key={c.path} className="flex items-baseline gap-1.5">
                  <GridLink
                    href={folderHref(c.path)}
                    aria-label={`${c.path}, ${counted(c.count, "link")}`}
                  >
                    {c.path}
                  </GridLink>
                  <span className="text-xs text-muted-foreground tabular-nums">{c.count}</span>
                </span>
              ))}
            </p>
          )
        }
      />
    </Pane>
  );
}

/**
 * A library with nothing in it: one sentence and the way to connect an
 * agent; what to tell one, in the sentence, only while none is connected.
 */
async function FirstRun() {
  const [{ data: tree }, remote] = await Promise.all([getTree(), mcpUrl()]);
  const reader = tree?.role === "reader";
  const prompt = reader ? READER_PROMPT : FIRST_PROMPT;
  if (tree?.agentConnected) {
    return (
      <PaneLine icon={<Library />}>
        {reader
          ? "You can read this library. Its admins can make you an Editor, so your agents can add to it."
          : "Nothing here yet. Your agent saves what's worth keeping as it works; to start now, tell it what to save."}
      </PaneLine>
    );
  }
  return (
    <PaneLine icon={<Library />} action={<ConnectButton remote={remote} />}>
      {reader
        ? "You can read this library. Its admins can make you an Editor, so your agents can add to it. Connect an agent, then tell it: "
        : "Nothing here yet. Connect an agent, then tell it: "}
      “{prompt}”
    </PaneLine>
  );
}
