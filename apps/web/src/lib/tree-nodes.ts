/**
 * What the explorer's tree lists under each folder, from what the
 * explorer's calls return (convex/explorer.ts): a pane tells the tree what
 * its own call read, and a branch opened in the tree reads once
 * (app/dashboard/explorer-actions.ts). Folders first, then files, at most
 * TREE_FILES files a folder: the rest are in the folder's pane. Pure.
 */
import {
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
  NEEDS,
  partHref,
  searchHref,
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

/**
 * Needs you, one flat list as an IDE's source control shows its changes:
 * each item a file, in the list's order (change requests, merges, what to
 * confirm, what to retire, then what waits for an agent). A request of
 * several changes is the one folder: its changed files, each with its letter.
 */
export function needKids(data: Needs): Kids {
  const item = (p: Needs["items"][number]): TreeNode => {
    const name = nameOf(p, data.titles);
    const parts = "parts" in p && p.parts ? p.parts : [];
    const change = p.kind === "add" || p.kind === "edit" || p.kind === "delete";
    // A request of several is a folder of its changes; of one, the changed file itself.
    if (change && parts.length > 1) {
      return {
        value: `needs/${itemId(p)}`,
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
  const person = NEED_GROUPS.flatMap((g) =>
    data.items.filter((p) => p.route === "person" && p.group === g.group),
  );
  // Each request of several: its changed files.
  for (const p of person) {
    const parts = "parts" in p && p.parts ? p.parts : [];
    if (parts.length < 2) continue;
    out[`needs/${itemId(p)}`] = {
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
  const all = [...person.map(item), ...waiting];
  // The request folders come first within the list's order, as they are: no re-sorting.
  out.needs = capped([], all, NEEDS, all.length);
  // `capped` counts files: a request of several is a folder, listed all the same.
  out.needs.nodes = all.slice(0, TREE_FILES);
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
