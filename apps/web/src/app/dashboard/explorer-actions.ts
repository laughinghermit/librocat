"use server";

import { getChildren } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

/**
 * The folders inside one, for a branch of the explorer's tree opened by its
 * chevron: one counted call, made once a branch and kept by the tree.
 */
export async function folderChildren(path: string) {
  await requireSession();
  const { data, error } = await getChildren(String(path).slice(0, 500));
  if (error || !data) throw new Error(error ?? "The folders couldn't be read.");
  return data.folders.map((f) => ({
    path: f.path,
    name: f.name,
    count: f.count,
    total: f.total,
    needs: f.needs,
  }));
}
