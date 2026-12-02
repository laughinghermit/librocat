"use server";

import { fetchMutation } from "convex/nextjs";
import { ConvexError } from "convex/values";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getToken } from "@/lib/auth-server";
import { needsHref, NEEDS as REVIEW } from "@/lib/explorer";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";

// Needs you's decisions. Approve applies a proposal as a revision by its
// author (Libro, or the agent that filed it); dismiss files it away for
// good; verify ("Still true") records that you checked a concept past its
// review date. Setting a review date may carry the date the person picked.
// A decision made in a list re-renders the list in place: the row leaves.
// One made on an item's own page goes on to `next` (its group), since the
// item is gone. Only a failure says so, on the page it was made on.

/** Libro's report by email: on or off for the signed-in member (Account). */
export async function setReportEmail(enabled: boolean): Promise<void> {
  try {
    const token = await getToken();
    await fetchMutation(api.report.setReportEmail, { enabled }, { token });
  } catch {
    redirect("/dashboard/account?error=email");
  }
  revalidatePath("/dashboard/account");
}

/** Every dashboard page that shows the shelf, its counts, or a concept it changed. */
const refresh = () => revalidatePath("/dashboard", "layout");

/**
 * One decision on what Libro or an agent proposed. `back`: where a failure
 * is said; `next`: where to go once it's made (an item's own page names
 * its group). The form may carry a review date.
 */
export async function decideProposal(
  id: string,
  decision: "approve" | "dismiss" | "verify",
  back: string,
  next: string | null,
  form?: FormData,
): Promise<void> {
  const picked = form?.get("date");
  const date = typeof picked === "string" && picked ? picked : undefined;
  let failed: string | null = null;
  try {
    const token = await getToken();
    await fetchMutation(
      api.libro.decide,
      { id: id as Id<"proposals">, decision, ...(date ? { date } : {}) },
      { token },
    );
  } catch (e) {
    // A date that isn't one, or has come already (convex/libro.ts pickedDate).
    failed = date && e instanceof ConvexError ? "date" : "decision";
  }
  if (failed) redirect(withLibro(safe(back), failed));
  refresh();
  if (next) redirect(safe(next));
}

/**
 * "Approve all": the items of one kind Libro is sure of (`sure`), or the
 * new concepts agents asked to add. One the server leaves (it changed
 * meanwhile) stays on the list.
 */
export async function approveAll(ids: string[], sure = false): Promise<void> {
  let failed = false;
  try {
    const token = await getToken();
    await fetchMutation(
      api.libro.approveAll,
      { ids: ids as Id<"proposals">[], ...(sure === true ? { sure: true } : {}) },
      { token },
    );
  } catch {
    failed = true;
  }
  if (failed) redirect(withLibro(REVIEW, "decision"));
  refresh();
}

/**
 * A change request: approve it, send it back to its agent with what to
 * change (a note, required), reject it with an optional reason, or
 * withdraw your own. `id` is the change, or the request of several it
 * belongs to (decided together). A failure, or a request found out of
 * date, lands on the request's page, which says why; `stay`: the decision
 * was made there, and the page then shows how it stands.
 */
export async function decideChange(
  id: string,
  decision: "approve" | "reject" | "send_back" | "withdraw",
  /** Made on a page: `true` lands on the request's, an address on that one. */
  stay: boolean | string,
  form?: FormData,
): Promise<void> {
  const said = form?.get("note");
  const note = typeof said === "string" ? said.trim().slice(0, 1_000) : "";
  const page = needsHref("approve", id);
  let failed: string | null = null;
  if (decision === "send_back" && !note) failed = "note";
  else {
    try {
      const token = await getToken();
      const out = await fetchMutation(
        api.changes.decide,
        { id, decision, ...(note ? { note } : {}) },
        { token },
      );
      if (out.status === "out_of_date") failed = "decision";
    } catch {
      failed = "decision";
    }
  }
  if (failed) redirect(withLibro(page, failed));
  refresh();
  if (stay) {
    // Back where it was decided, saying so: the address differs, so the page is read again.
    const to = typeof stay === "string" && stay.startsWith("/dashboard/") ? stay : page;
    redirect(`${to}${to.includes("?") ? "&" : "?"}done=${decision}`);
  }
}

/** Put an approved change back as it was (convex/changes.ts revert): from the request's page. */
export async function revertChange(id: string): Promise<void> {
  let failed = false;
  // While the library approves changes, a revert by someone who can't approve is a request of its own.
  let asked: string | null = null;
  try {
    const token = await getToken();
    const out = await fetchMutation(api.changes.revert, { id }, { token });
    if ("requested" in out) asked = out.request_id;
  } catch {
    failed = true;
  }
  const page = needsHref("approve", id);
  if (failed) redirect(withLibro(page, "revert"));
  refresh();
  redirect(asked ? `${needsHref("approve", asked)}?done=asked` : `${page}?done=reverted`);
}

/** "Approve changes" on or off for the open library (Settings › Library; its Admins only). */
export async function setApprovals(enabled: boolean): Promise<void> {
  let failed = false;
  try {
    const token = await getToken();
    await fetchMutation(api.changes.setApprovals, { enabled }, { token });
  } catch {
    failed = true;
  }
  if (failed) redirect("/dashboard/settings?error=approvals");
  refresh();
}

/** Whether Editors approve changes too, or only Admins (Settings › Library; its Admins only). */
export async function setEditorApprovals(enabled: boolean): Promise<void> {
  let failed = false;
  try {
    const token = await getToken();
    await fetchMutation(api.changes.setEditorApprovals, { enabled }, { token });
  } catch {
    failed = true;
  }
  if (failed) redirect("/dashboard/settings?error=approvals");
  refresh();
}

/** Dismiss a question nothing answered, or a file no concept cites, from Needs you. */
export async function dismissGap(kind: "question" | "source", key: string): Promise<void> {
  let failed = false;
  try {
    const token = await getToken();
    await fetchMutation(api.dashboard.dismissGap, { kind, key }, { token });
  } catch {
    failed = true;
  }
  if (failed) redirect(withLibro(REVIEW, "decision"));
  refresh();
}

/** Only a dashboard path: a decision never sends anyone off the site. */
function safe(to: string): string {
  return to.startsWith("/dashboard") && !to.startsWith("//") ? to : REVIEW;
}

/** `back` with what failed, after any query it already has. */
const withLibro = (back: string, failed: string) =>
  `${back}${back.includes("?") ? "&" : "?"}libro=${failed}`;
