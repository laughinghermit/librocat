/**
 * What the explorer's tree lists under each folder, from what the
 * explorer's calls return (convex/explorer.ts): a pane tells the tree what
 * its own call read, and a branch opened in the tree reads once
 * (app/dashboard/explorer-actions.ts). Folders first, then files, at most
 * TREE_FILES files a folder: the rest are in the folder's pane. Pure.
 */
import {
  AGENT_GROUP,
  changeHref,
  changeMark,
  conceptLabel,
  dayLabel,
  fileHref,
  filesHref,
  folderHref,
  folderLabel,
  historyHref,
  MARK_WORD,
  NEED_GROUPS,
  needSlug,
  needsHref,
  partHref,
  searchHref,
  TREE_FILES,
  type TreeChildren,
  type TreeNode,
  todayFor,
} from "./explorer";
import { conceptHref } from "./hrefs";
import type { Files, HistoryRows, Needs } from "./librocat";
import { itemHref, itemId, nameOf, noteHref } from "./need-words";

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

/** A Concepts folder ("" its root): its folders, then its first concepts of `count`. */
export function folderKids(
  path: string,
  folders: FolderRow[],
  files: FileRow[],
  count: number,
): Kids {
  const value = path ? `concepts/${path}` : "concepts";
  return {
    [value]: capped(folders.map(folderNode), files.map(conceptNode), folderHref(path), count),
  };
}

/** Needs you's folders: each group with something waiting, and what waits for an agent. */
export function needGroups(
  groups: { group: string; label: string; count: number }[],
  agent: number,
): TreeNode[] {
  const nodes: TreeNode[] = groups
    .filter((g) => g.count > 0)
    .map((g) => {
      const slug = needSlug(g.group);
      return {
        value: `needs/${slug}`,
        href: needsHref(slug),
        name: g.label,
        label: folderLabel(g.label, g.count, "item"),
        kind: "folder",
        branch: true,
      };
    });
  if (agent > 0) {
    nodes.push({
      value: `needs/${AGENT_GROUP.slug}`,
      href: needsHref(AGENT_GROUP.slug),
      name: AGENT_GROUP.label,
      label: folderLabel(AGENT_GROUP.label, agent, "item"),
      kind: "folder",
      branch: true,
    });
  }
  return nodes;
}

/** Needs you, every group the call read: each item a file. `all`: the call read every group. */
export function needKids(data: Needs, all: boolean): Kids {
  const item = (p: Needs["items"][number]): TreeNode => {
    const name = nameOf(p, data.titles);
    const parts = "parts" in p && p.parts ? p.parts : [];
    const change = p.kind === "add" || p.kind === "edit" || p.kind === "delete";
    // A request of several is a folder of its changes; of one, the changed file itself.
    if (change && parts.length > 1) {
      return {
        value: `needs/approve/${itemId(p)}`,
        href: itemHref(p),
        name: "title" in p && p.title ? p.title : name,
        label: folderLabel("title" in p && p.title ? p.title : name, parts.length, "change"),
        kind: "folder",
        branch: true,
      };
    }
    const mark = change ? changeMark(p.kind) : undefined;
    return {
      value: `need:${itemId(p)}`,
      href: itemHref(p),
      name,
      label: mark ? `${name}, ${MARK_WORD[mark]}` : `${name}, item`,
      kind: "file",
      icon: change ? "change" : "concept",
      ...(mark ? { mark } : {}),
    };
  };
  const out: Kids = {};
  for (const g of NEED_GROUPS) {
    const items = data.items.filter((p) => p.route === "person" && p.group === g.group);
    if (!all && items.length === 0) continue;
    out[`needs/${g.slug}`] = capped([], items.map(item), needsHref(g.slug), items.length);
    // Each request of several: its changed files.
    for (const p of items) {
      const parts = "parts" in p && p.parts ? p.parts : [];
      if (parts.length < 2) continue;
      out[`needs/approve/${itemId(p)}`] = {
        nodes: parts.map((x): TreeNode => {
          const name = data.titles[x.subject] ?? x.title ?? x.subject;
          const mark = changeMark(x.kind);
          return {
            value: `part:${x.id}`,
            href: partHref(itemId(p), x.id),
            name,
            label: mark ? `${name}, ${MARK_WORD[mark]}` : name,
            kind: "file",
            icon: "change",
            ...(mark ? { mark } : {}),
          };
        }),
      };
    }
  }
  const w = data.waiting_for_agent;
  const waiting: TreeNode[] = [
    ...w.questions.map(
      (q): TreeNode => ({
        value: `question:${q.key}`,
        href: searchHref(q.text),
        name: q.text,
        label: `${q.text}, question`,
        kind: "file",
        icon: "question",
      }),
    ),
    ...(w.asks ?? []).map(
      (n): TreeNode => ({
        value: `note:${n.id}`,
        href: noteHref(n.target),
        name: n.text,
        label: `${n.text}, note for agents`,
        kind: "file",
        icon: "change",
      }),
    ),
    ...w.files.map(
      (f): TreeNode => ({
        value: `waiting:${f.id}`,
        href: fileHref(f.id),
        name: f.title,
        label: `${f.title}, file`,
        kind: "file",
        icon: "file",
      }),
    ),
    ...data.items.filter((p) => p.route === "agent").map(item),
  ];
  out[`needs/${AGENT_GROUP.slug}`] = capped(
    [],
    waiting,
    needsHref(AGENT_GROUP.slug),
    waiting.length,
  );
  if (all) out.needs = { nodes: needGroups(data.groups, w.count) };
  return out;
}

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
 * History: its days as folders (when the call read a page of every day's)
 * and each day's changes as files, each opening the concept at that
 * version. `tz`: the viewer's minutes behind UTC.
 */
export function historyKids(data: HistoryRows, tz: number, day?: string): Kids {
  const today = todayFor(tz);
  const change = (r: HistoryRows["rows"][number]): TreeNode => ({
    value: r.id ? `change:${r.revision}/${r.id}` : `change:${r.key}`,
    href: r.id ? changeHref(todayFor(tz, r.at), r.revision, r.id, tz) : historyHref(day, tz),
    name: r.title,
    label: `${r.title}, change`,
    kind: "file",
    icon: "revision",
  });
  const out: Kids = {};
  for (const d of data.days) {
    const rows = data.rows.filter((r) => todayFor(tz, r.at) === d.day);
    // The last day of a page may go on past it: its pane has them all.
    const cut = !day && data.cursor !== null && d === data.days.at(-1);
    out[`history/${d.day}`] = capped(
      [],
      rows.map(change),
      historyHref(d.day, tz),
      cut ? Math.max(d.count, TREE_FILES + 1) : d.count,
    );
  }
  if (!day) {
    out.history = {
      nodes: data.days.map((d): TreeNode => {
        const name = dayLabel(d.day, today);
        return {
          value: `history/${d.day}`,
          href: historyHref(d.day, tz),
          name,
          label: folderLabel(name, d.count, "change"),
          kind: "folder",
          branch: d.count > 0,
        };
      }),
    };
  }
  return out;
}
