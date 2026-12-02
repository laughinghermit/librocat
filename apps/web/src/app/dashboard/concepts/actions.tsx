"use server";

import { ConceptView } from "@/components/concept-view";
import { RevisionChanges } from "@/components/revision-changes";
import { conceptHref, getLibraryHistory, getRevision } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

/**
 * A concept opened in place, in one counted call: a Library row's whole
 * view, or `brief`, inside a Needs you row (its text, its line, its links).
 */
export async function openConcept(id: string, brief = false) {
  await requireSession();
  return <ConceptView id={id} brief={brief} />;
}

/**
 * One History entry opened in place, in one counted call reading two
 * revisions: what that version changed from the one before, and the link
 * to read it in full (from the History tab, `from` brings its back control
 * there).
 */
export async function openRevision(id: string, revision: string, from?: "history") {
  await requireSession();
  const { data, error } = await getRevision(id, revision);
  if (error) throw new Error(error);
  if (!data) {
    return <p className="text-sm text-muted-foreground">This version is no longer kept.</p>;
  }
  return (
    <RevisionChanges
      changes={data.changes}
      href={`${conceptHref(id)}?rev=${revision}${from === "history" ? "&back=history" : ""}`}
    />
  );
}

/** The Library's History tab, a page of it: one counted call, when the tab is first opened. */
export async function loadHistory(
  cursor: string | null,
  order: "newest" | "oldest" = "newest",
  range: { since?: number; until?: number } = {},
) {
  await requireSession();
  const since = typeof range.since === "number" ? range.since : undefined;
  const until = typeof range.until === "number" ? range.until : undefined;
  const { data, error } = await getLibraryHistory(cursor, order, {
    ...(since === undefined ? {} : { since }),
    ...(until === undefined ? {} : { until }),
  });
  if (error || !data) throw new Error(error ?? "The history couldn't be read.");
  return data;
}
