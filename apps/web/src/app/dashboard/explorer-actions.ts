"use server";

import { folderOfValue, type TreeChildren } from "@/lib/explorer";
import { getChildren, getFiles, getHistory, getNeeds } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";
import { fileKids, folderKids, historyKids, needKids } from "@/lib/tree-nodes";

/**
 * What's inside a folder of the explorer's tree, for a branch opened
 * there: one counted call, made once a branch and kept by the tree. It
 * answers with every folder that call read (History's days come with
 * their changes, Needs you's groups together), so their branches open
 * without another. `tz`: the viewer's minutes behind UTC.
 */
export async function treeChildren(
  value: string,
  tz: number,
): Promise<Record<string, TreeChildren>> {
  await requireSession();
  const v = String(value).slice(0, 600);
  const fail = (error: string | null | undefined, what: string): never => {
    throw new Error(error ?? `The ${what} couldn't be read.`);
  };
  const path = folderOfValue(v);
  if (path !== null) {
    const { data, error } = await getChildren(path, true);
    if (!data) return fail(error, "folder");
    return folderKids(path, data.folders, data.files, data.count);
  }
  if (v === "needs" || v.startsWith("needs/")) {
    const { data, error } = await getNeeds();
    if (!data) return fail(error, "items");
    return needKids(data, true);
  }
  if (v.startsWith("files/")) {
    const kind = v.slice(6);
    const { data, error } = await getFiles(kind, undefined, 20);
    if (!data) return fail(error, "files");
    return fileKids(kind, data);
  }
  if (v === "history" || v.startsWith("history/")) {
    const day = v === "history" ? undefined : v.slice(8);
    const offset = Math.max(-840, Math.min(840, Math.round(Number(tz) || 0)));
    const { data, error } = await getHistory({ day, offset: -offset });
    if (!data) return fail(error, "history");
    return historyKids(data, offset, day);
  }
  return {};
}
