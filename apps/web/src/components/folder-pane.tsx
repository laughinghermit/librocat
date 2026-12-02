import { ConnectButton } from "@/components/connect-panel";
import { CopyButton } from "@/components/copy-button";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { FolderMapPane } from "@/components/folder-map-pane";
import { Stamp } from "@/components/local-date";
import { RequestChange } from "@/components/request-change";
import { TabLink } from "@/components/tab-link";
import { Badge } from "@/components/ui/badge";
import { GridLink } from "@/components/ui/grid";
import {
  CONCEPTS,
  counted,
  folderHref,
  folderLabel,
  needsMark,
  orderOf,
  sortOf,
  withOrder,
} from "@/lib/explorer";
import { conceptHref, getFolder, getTree, mcpUrl } from "@/lib/librocat";
import { folderKids } from "@/lib/tree-nodes";

/** What a folder's address carries. */
export type FolderParams = { sort?: string; after?: string; from?: string; view?: string };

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
 * line. One counted call (convex/explorer.ts folder). At the root, `view=map`
 * shows the library's map instead.
 */
export async function FolderPane({ path, params }: { path: string; params: FolderParams }) {
  const base = folderHref(path);
  const top: Crumb = { label: "Concepts", href: path ? CONCEPTS : undefined };
  const views = !path && (
    <nav aria-label="View" className="flex gap-1 max-md:hidden">
      <TabLink
        href={CONCEPTS}
        current={params.view !== "map"}
        variant="pill"
        size="sm"
        control="library.view"
      >
        List
      </TabLink>
      <TabLink
        href={`${CONCEPTS}?view=map`}
        current={params.view === "map"}
        variant="pill"
        size="sm"
        control="library.view"
      >
        Map
      </TabLink>
    </nav>
  );
  if (!path && params.view === "map") {
    return (
      <Pane crumbs={[top]} actions={views}>
        <FolderMapPane />
      </Pane>
    );
  }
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
  const here =
    order === "newest" && !params.after
      ? { kids: folderKids(path, data.folders, data.files, data.count) }
      : undefined;
  const folders: ListRow[] = params.after
    ? []
    : data.folders.map((f) => ({
        key: `folder:${f.path}`,
        href: folderHref(f.path),
        id: f.path,
        icon: "folder",
        name: f.name,
        label: folderLabel(f.name, f.total),
        count: counted(f.total, "concept"),
        line: f.line,
        mark: needsMark(f.needs, true),
        cells: [f.updatedAt ? <Stamp key="at" at={f.updatedAt} /> : "", ""],
      }));
  const files: ListRow[] = data.files.map((c) => ({
    key: c.id,
    href: conceptHref(c.id),
    id: c.id,
    icon: "concept",
    name: c.title,
    mark: needsMark(c.needs ? 1 : 0, false),
    badge: STATUS_LABEL[c.status] ? (
      <Badge variant="outline">{STATUS_LABEL[c.status]}</Badge>
    ) : undefined,
    cells: [<Stamp key="at" at={c.updatedAt} />, byOf(c)],
  }));
  const rows = [...folders, ...files];
  if (rows.length === 0) {
    return (
      <Pane crumbs={crumbs} here={here}>
        {path ? <PaneLine>This folder is empty.</PaneLine> : <FirstRun />}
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
        path
          ? role !== undefined && role !== "reader" && <RequestChange target={{ dir: path }} />
          : views
      }
      here={here}
    >
      <ExplorerList
        head={[
          { label: "Name", sort: { href: withOrder(base, name.next), direction: name.direction } },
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
 * A library with nothing in it: one calm line and the way to connect an
 * agent; what to tell one, to copy, only while none is connected.
 */
async function FirstRun() {
  const [{ data: tree }, remote] = await Promise.all([getTree(), mcpUrl()]);
  const reader = tree?.role === "reader";
  const prompt = reader ? READER_PROMPT : FIRST_PROMPT;
  if (tree?.agentConnected) {
    return (
      <PaneLine>
        {reader
          ? "You can read this library. Its admins can make you an Editor, so your agents can add to it."
          : "Nothing here yet. Your agent saves what's worth keeping as it works; to start now, tell it what to save."}
      </PaneLine>
    );
  }
  return (
    <PaneLine
      action={
        <div className="flex flex-wrap items-center gap-2">
          <ConnectButton remote={remote} />
          <CopyButton value={prompt} text="Copy prompt" size="default" />
        </div>
      }
    >
      {reader
        ? "You can read this library. Its admins can make you an Editor, so your agents can add to it. Connect an agent, then tell it: "
        : "Nothing here yet. Connect an agent, then tell it: "}
      “{prompt}”
    </PaneLine>
  );
}
