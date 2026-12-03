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
  fileHref,
  filesHref,
  folderHref,
  folderLabel,
  historyHref,
  NEED_GROUPS,
  needKindValue,
  needsHref,
  TREE_FILES,
  type TreeChildren,
  type TreeNode,
  UNFILED,
  UNFILED_HREF,
  UNFILED_NAME,
} from "./explorer";
import {
  dayName,
  monthName,
  type Span,
  spanOfValue,
  type Unit,
  weekName,
  weeksOf,
} from "./history-periods";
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
 * pane shows items. Each kind with something in it, A to Z as the list
 * shows them (Change requests, Confirm, Merges, Retire, then Waiting for
 * your agent); a green dot on a kind the person decides (`decides`),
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

/** One kind's first files, A to Z (convex/explorer.ts files, `order: "title"`). */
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

/** A History address for a span of days, inclusive. */
export const spanHref = (span: Span | undefined, tz: number) =>
  historyHref({ ...(span ? { from: span.from, to: span.to } : {}), tz });

const periodFolder = (value: string, name: string, label: string, tz: number): TreeNode => ({
  value,
  href: spanHref(spanOfValue(value), tz),
  name,
  label,
  kind: "folder",
  branch: true,
});

/**
 * History's periods as the tree lists them (history-periods.ts), from
 * which a read found (convex/explorer.ts historyPeriods, or a History
 * screen's first page): History's years; a year's months; a month's
 * weeks, each with its days. Year, month and week are folders, a day the
 * leaf ("Dec 2, 2026"), newest first, no counts. `of`: the year or month
 * the keys are under. `tz`: the viewer's minutes behind UTC.
 */
export function periodKids(unit: Unit, of: string | null, keys: string[], tz: number): Kids {
  if (unit === "year") {
    return {
      history: { nodes: keys.map((y) => periodFolder(`year:${y}`, y, y, tz)) },
    };
  }
  if (unit === "month") {
    return {
      [`year:${of}`]: {
        nodes: keys.map((m) =>
          periodFolder(`month:${m}`, monthName(m), `${monthName(m)} ${m.slice(0, 4)}`, tz),
        ),
      },
    };
  }
  const weeks = weeksOf(keys);
  const out: Kids = {
    [`month:${of}`]: {
      nodes: weeks.map((w) => {
        const name = weekName(w.start, w.end);
        return periodFolder(`week:${w.start}`, name, `Week of ${name}, ${w.start.slice(0, 4)}`, tz);
      }),
    },
  };
  for (const w of weeks) {
    out[`week:${w.start}`] = {
      nodes: w.days.map(
        (d): TreeNode => ({
          value: `day:${d}`,
          href: spanHref({ from: d, to: d }, tz),
          name: dayName(d),
          label: dayName(d),
          kind: "file",
          icon: "day",
        }),
      ),
    };
  }
  return out;
}

/** The tree's periods from a History screen's first page (what lies under its span), else none. */
export function historyKids(
  data: HistoryRows,
  span: Span | undefined,
  tz: number,
): Kids | undefined {
  if (!("periods" in data) || !data.periods) return undefined;
  const of = span
    ? data.periods.unit === "month"
      ? span.from.slice(0, 4)
      : span.from.slice(0, 7)
    : null;
  return periodKids(data.periods.unit, of, data.periods.keys, tz);
}
