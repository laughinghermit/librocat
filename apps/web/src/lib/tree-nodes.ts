/**
 * What the explorer's tree lists under each folder, from what the
 * explorer's calls return (convex/explorer.ts): a pane tells the tree what
 * its own call read, and a branch opened in the tree reads once
 * (app/dashboard/explorer-actions.ts). Folders first, then files, at most
 * TREE_FILES files a folder: the rest are in the folder's pane. Pure.
 */
import {
  AGENT_GROUP,
  conceptLabel,
  counted,
  dayLabel,
  fileHref,
  filesHref,
  folderHref,
  folderLabel,
  historyHref,
  NEED_GROUPS,
  needKindValue,
  needsHref,
  TREE_DAYS,
  TREE_FILES,
  type TreeChildren,
  type TreeNode,
  todayFor,
  UNFILED,
  UNFILED_HREF,
  UNFILED_NAME,
} from "./explorer";
import { conceptHref } from "./hrefs";
import type { Files, HistoryRows, Needs } from "./librocat";

type Kids = Record<string, TreeChildren>;

/** `files` cut to what the tree lists, and where the rest are. */
function capped(nodes: TreeNode[], files: TreeNode[], href: string, total: number): TreeChildren {
  const shown = files.slice(0, TREE_FILES);
  return {
    nodes: [...nodes, ...shown],
    ...(total > shown.length ? { more: { href, total } } : {}),
  };
}

type FolderRow = { path: string; name: string; count: number; total: number; needs: number };
type FileRow = { id: string; title: string; needs: boolean };

export const folderNode = (f: FolderRow): TreeNode => ({
  value: `concepts/${f.path}`,
  href: folderHref(f.path),
  name: f.name,
  label: folderLabel(f.name, f.total),
  kind: "folder",
  branch: f.total > 0,
  needs: f.needs,
});

export const conceptNode = (f: FileRow): TreeNode => ({
  value: `concept:${f.id}`,
  href: conceptHref(f.id),
  name: f.title,
  label: conceptLabel(f.title),
  kind: "file",
  icon: "concept",
  needs: f.needs ? 1 : 0,
});

/** Unfiled, the root's last folder: the concepts in no folder (`count` of them). */
export const unfiledNode = (count: number): TreeNode => ({
  value: UNFILED,
  href: UNFILED_HREF,
  name: UNFILED_NAME,
  label: folderLabel(UNFILED_NAME, count),
  kind: "folder",
  branch: true,
});

/**
 * A Concepts folder: its folders, then its first concepts of `count`. The
 * root ("") lists folders only, Unfiled last, holding the concepts in no
 * folder.
 */
export function folderKids(
  path: string,
  folders: FolderRow[],
  files: FileRow[],
  count: number,
): Kids {
  if (path) {
    return {
      [`concepts/${path}`]: capped(
        folders.map(folderNode),
        files.map(conceptNode),
        folderHref(path),
        count,
      ),
    };
  }
  const loose = Math.max(count, files.length);
  return {
    concepts: { nodes: [...folders.map(folderNode), ...(loose > 0 ? [unfiledNode(loose)] : [])] },
    ...(loose > 0
      ? {
          [UNFILED]: capped([], files.map(conceptNode), UNFILED_HREF, loose),
        }
      : {}),
  };
}

/** A kind of Needs you in the tree: a folder that opens its list (`?kind=`), no count on the row. */
const kindNode = (slug: string, name: string, count: number, dot: boolean): TreeNode => ({
  value: needKindValue(slug),
  href: needsHref(slug),
  name,
  label: `${name}, ${counted(count, "item")}`,
  kind: "folder",
  ...(dot ? { needs: count } : {}),
});

/**
 * Needs you's kinds, as the tree lists them: the tree shows groups, the
 * pane shows items. Each kind with something in it, in the list's order
 * (change requests, merges, what to confirm, what to retire), then what
 * waits for an agent; a green dot on a kind the person decides (`decides`),
 * never on an agent's. From counts a call already read (convex/explorer.ts
 * tree, needs): `groups`, each kind's; `agent`, what waits for an agent.
 */
export function needKinds(
  groups: { group: string; count: number }[],
  agent: number,
  decides: boolean,
): TreeChildren {
  const nodes = NEED_GROUPS.flatMap((g) => {
    const n = groups.find((x) => x.group === g.group)?.count ?? 0;
    return n > 0 ? [kindNode(g.slug, g.label, n, decides)] : [];
  });
  if (agent > 0) nodes.push(kindNode(AGENT_GROUP.slug, AGENT_GROUP.label, agent, false));
  return { nodes };
}

/** Needs you's kinds from its own read (convex/explorer.ts needs). */
export const needKids = (data: Needs, decides: boolean): Kids => ({
  needs: needKinds(data.groups, data.waiting_for_agent.count, decides),
});

/** Files' folders: the kinds the library has. */
export const kindNodes = (kinds: { kind: string; label: string; count: number }[]): TreeNode[] =>
  kinds.map((k) => ({
    value: `files/${k.kind}`,
    href: filesHref(k.kind),
    name: k.label,
    label: folderLabel(k.label, k.count, "file"),
    kind: "folder",
    branch: k.count > 0,
  }));

/** One kind's first files, newest first. */
export function fileKids(kind: string, data: Files): Kids {
  const total = data.kinds.find((k) => k.kind === kind)?.count ?? data.files.length;
  const files = data.files.map(
    (f): TreeNode => ({
      value: `file:${f.id}`,
      href: fileHref(f.id, f.kind),
      name: f.title,
      label: `${f.title}, file`,
      kind: "file",
      icon: "file",
    }),
  );
  return { [`files/${kind}`]: capped([], files, filesHref(kind), total) };
}

/**
 * History's days, as the timeline's first page has them: each a leaf named
 * by its date (never "Today"; how many changes is in its name for a screen
 * reader, not on the row), the latest TREE_DAYS;
 * "Older" goes on down the timeline. `tz`: the viewer's minutes behind UTC.
 */
export function historyKids(data: HistoryRows, tz: number): Kids {
  const today = todayFor(tz);
  const days = data.days.slice(0, TREE_DAYS);
  const nodes = days.map((d): TreeNode => {
    const name = dayLabel(d.day, today);
    return {
      value: `day:${d.day}`,
      href: historyHref(d.day, tz),
      name,
      label: `${name}, ${d.count.toLocaleString("en-US")} change${d.count === 1 ? "" : "s"}`,
      kind: "file",
      icon: "day",
    };
  });
  const older =
    data.cursor !== null
      ? `${historyHref(undefined, tz)}${tz ? "&" : "?"}after=${encodeURIComponent(data.cursor)}`
      : data.days.length > TREE_DAYS
        ? historyHref(undefined, tz)
        : null;
  return {
    history: {
      nodes,
      ...(older ? { more: { href: older, total: data.days.length, label: "Older" } } : {}),
    },
  };
}
