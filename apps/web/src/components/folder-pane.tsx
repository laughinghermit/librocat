import { Folder, Library } from "lucide-react";
import { redirect } from "next/navigation";
import { ErrorAlert } from "@/components/error-alert";
import { ExplorerList, type ListRow } from "@/components/explorer-list";
import { type Crumb, Pane, PaneLine } from "@/components/explorer-pane";
import { ConnectTrigger } from "@/components/library-dialogs";
import { Stamp } from "@/components/local-date";
import { Badge } from "@/components/ui/badge";
import { ChangeLetter, GridLink, GridWaits, NeedsDot } from "@/components/ui/grid";
import {
  CONCEPTS,
  counted,
  decidesHere,
  folderHref,
  folderLabel,
  orderOf,
  partHref,
  sortOf,
  UNFILED,
  UNFILED_HREF,
  UNFILED_LINE,
  UNFILED_NAME,
  withOrder,
} from "@/lib/explorer";
import { conceptHref, getFolder, getTree } from "@/lib/librocat";
import { itemHref, waitsWord } from "@/lib/need-words";
import { conceptDot, dotsFrom, folderDot, waitingAt, waitingFirst } from "@/lib/needs-dots";
import { folderKids } from "@/lib/tree-nodes";

/** What a folder's address carries. */
export type FolderParams = {
  sort?: string;
  after?: string;
  from?: string;
  /** `read`: the folder read as one page, removed 2026-12-02; its address lands on the list. */
  view?: string;
  /** At Concepts' root, `1`: Unfiled, the concepts in no folder (lib/explorer.ts UNFILED). */
  unfiled?: string;
  /** A row once opened beside the list: the page sends it to the concept's own address. */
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
 * line. A folder is its list: a concept is read on its own page. What
 * waits for the person is said in words in the Needs you column. A
 * folder's Request a change is in its right-click menu. One counted call (convex/explorer.ts folder).
 */
export async function FolderPane({ path, params }: { path: string; params: FolderParams }) {
  // Concepts' root lists folders only, Unfiled last; Unfiled lists the concepts in no folder.
  const unfiled = !path && params.unfiled === "1";
  const base = unfiled ? UNFILED_HREF : folderHref(path);
  // The folder read as one page is gone: an old link lands on the list.
  if (params.view === "read") redirect(base);
  const top: Crumb = { label: "Concepts", href: path || unfiled ? CONCEPTS : undefined };
  const order = orderOf(params.sort);
  const { data, error } = await getFolder(path, order, params.after, true);
  if (!data) {
    return (
      <Pane crumbs={[top]}>
        <div className="pt-4">
          <ErrorAlert>{error ?? "This folder couldn't be read."}</ErrorAlert>
        </div>
      </Pane>
    );
  }
  const crumbs: Crumb[] = unfiled
    ? [top, { label: UNFILED_NAME }]
    : [
        top,
        ...data.crumbs.map((c) => ({
          label: c.name,
          href: c.path === path ? undefined : folderHref(c.path),
        })),
      ];
  const sorted = withOrder(base, order);
  // Editors and Admins may leave a note for agents on a folder (its right-click menu).
  const tree = (await getTree()).data;
  const role = tree?.role;
  const asks = role !== undefined && role !== "reader";
  // What waits is said only to who decides it (lib/explorer.ts decidesHere): it needs no one else.
  const decides = tree ? decidesHere(tree) : false;
  // The dots, from what the tree itself read (lib/needs-dots.ts): the same rows carry one on both sides.
  const dots = dotsFrom(decides && tree ? tree.needs.marks : { concepts: [], folders: [] });
  const waitsHere = (value: string) => waitingAt(dots, value);
  // The tree lists a folder's newest files: this call read them when it's in that order, from the top.
  const kids =
    order === "newest" && !params.after
      ? folderKids(path, data.folders, data.files, data.count)
      : undefined;
  const here = unfiled ? { value: UNFILED, kids } : kids ? { kids } : undefined;
  const folders: ListRow[] =
    params.after || unfiled
      ? []
      : data.folders.map((f) => ({
          key: `folder:${f.path}`,
          href: folderHref(f.path),
          id: f.path,
          icon: "folder",
          name: f.name,
          label: folderLabel(f.name, f.total),
          line: f.line,
          ...(asks ? { request: f.path } : {}),
          cells: [
            waitsHere(folderDot(f.path)) > 0 ? (
              <GridWaits key="waits" href={folderHref(f.path)}>
                <NeedsDot label="Needs you" />
                {waitsHere(folderDot(f.path)).toLocaleString("en-US")} waiting
              </GridWaits>
            ) : (
              ""
            ),
            String(f.total),
            f.updatedAt ? <Stamp key="at" at={f.updatedAt} /> : "",
            "",
          ],
        }));
  const files: ListRow[] = data.files.map((c) => ({
    key: c.id,
    href: conceptHref(c.id),
    id: c.id,
    icon: "concept",
    name: c.title,
    // Its gist under its title, as a folder has its scope note: none, no line.
    ...(c.description ? { line: c.description } : {}),
    badge: STATUS_LABEL[c.status] ? (
      <Badge variant="outline">{STATUS_LABEL[c.status]}</Badge>
    ) : undefined,
    cells: [
      // What waits on it, in the words of its own page's notice, to that item in Needs you.
      waitsHere(conceptDot(c.id)) > 0 ? (
        <GridWaits key="waits" href={c.waits ? itemHref(c.waits) : "/dashboard/needs"}>
          <NeedsDot label="Needs you" />
          {c.waits ? waitsWord(c.waits.kind) : "Waiting"}
        </GridWaits>
      ) : (
        ""
      ),
      "",
      c.updatedAt ? <Stamp key="at" at={c.updatedAt} /> : "",
      byOf(c),
    ],
  }));
  // At the root, the concepts in no folder are one folder, Unfiled, after the others.
  const loose = Math.max(data.count, data.files.length);
  const waiting = waitsHere(UNFILED);
  const latest = Math.max(0, ...data.files.map((c) => c.updatedAt ?? 0));
  const unfiledRow: ListRow[] =
    !path && !unfiled && !params.after && loose > 0
      ? [
          {
            key: "folder:unfiled",
            href: UNFILED_HREF,
            id: UNFILED_NAME,
            icon: "folder",
            name: UNFILED_NAME,
            label: folderLabel(UNFILED_NAME, loose),
            line: UNFILED_LINE,
            cells: [
              waiting > 0 ? (
                <GridWaits key="waits" href={UNFILED_HREF}>
                  <NeedsDot label="Needs you" />
                  {waiting.toLocaleString("en-US")} waiting
                </GridWaits>
              ) : (
                ""
              ),
              String(loose),
              latest ? <Stamp key="at" at={latest} /> : "",
              "",
            ],
          },
        ]
      : [];
  // A concept that exists only as a waiting change request, as the tree lists it in its
  // folder: its letter in the Needs you column, opening to what's proposed. On the first page.
  const adds: ListRow[] =
    decides && tree && !params.after && (path || unfiled)
      ? (tree.needs.marks.adds ?? [])
          .filter((a) => (a.id.includes("/") ? a.id.slice(0, a.id.lastIndexOf("/")) : "") === path)
          .map((a) => ({
            key: `added:${a.change}`,
            href: partHref(a.request, a.change),
            id: a.id,
            icon: "concept",
            name: a.title,
            label: `${a.title}, new, waiting for approval`,
            cells: [
              <GridWaits key="waits" href={partHref(a.request, a.change)}>
                <ChangeLetter mark="A" />
                Waiting for approval
              </GridWaits>,
              "",
              "",
              "",
            ],
          }))
      : [];
  // What waits comes first, folders among folders and files among files (the server sends
  // waiting concepts first, convex/explorer.ts folder `waiting`); the chosen order inside each.
  const rowWaits = (r: ListRow) =>
    r.key.startsWith("added:")
      ? 1
      : r.key === "folder:unfiled"
        ? waiting
        : r.key.startsWith("folder:")
          ? waitsHere(folderDot(r.id))
          : waitsHere(conceptDot(r.id));
  const rows =
    path || unfiled
      ? [...waitingFirst(folders, rowWaits), ...adds, ...files]
      : waitingFirst([...folders, ...unfiledRow], rowWaits);
  // The Needs you column shows on every page while anything here waits, on whichever page it is.
  const anyWaiting = adds.length > 0 || (unfiled ? waiting > 0 : waitsHere(folderDot(path)) > 0);
  if (rows.length === 0) {
    return (
      <Pane crumbs={crumbs} here={here}>
        {path || unfiled ? (
          <PaneLine icon={<Folder />}>This folder is empty.</PaneLine>
        ) : (
          <FirstRun />
        )}
      </Pane>
    );
  }
  const name = sortOf("name", order);
  const changed = sortOf("changed", order);
  return (
    <Pane crumbs={crumbs} here={here}>
      <ExplorerList
        head={[
          { label: "Name", sort: { href: withOrder(base, name.next), direction: name.direction } },
          // Left out when nothing on the page waits; it gives way after By as the pane narrows.
          { label: "Needs you", kind: "needs", narrow: "lg", keep: anyWaiting },
          { label: "Items", kind: "count" },
          {
            label: "Changed",
            kind: "date",
            sort: { href: withOrder(base, changed.next), direction: changed.direction },
          },
          { label: "By", kind: "who", narrow: "xl" },
        ]}
        rows={rows}
        base={sorted}
        more={
          // The root lists folders only: its concepts page under Unfiled.
          data.cursor && (path || unfiled)
            ? `${sorted}${sorted.includes("?") ? "&" : "?"}after=${encodeURIComponent(data.cursor)}`
            : null
        }
        moreFrom="from"
        offset={params.after ? Math.max(0, Number(params.from) - 1 || 0) : 0}
        first={sorted}
        under={
          data.connected.length > 0 && (
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 pl-6 text-sm">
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
  const { data: tree } = await getTree();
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
    <PaneLine icon={<Library />} action={<ConnectTrigger place="page" />}>
      {reader
        ? "You can read this library. Its admins can make you an Editor, so your agents can add to it. Connect an agent, then tell it: "
        : "Nothing here yet. Connect an agent, then tell it: "}
      “{prompt}”
    </PaneLine>
  );
}
