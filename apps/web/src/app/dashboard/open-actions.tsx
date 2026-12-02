"use server";

import type { ReactNode } from "react";
import { ProposedChange } from "@/components/request-view";
import { RowDocument, RowFile } from "@/components/row-document";
import { requireSession } from "@/lib/require-session";

/**
 * A document (a concept, or a kept file), to open in its row of a list (explorer-list.tsx): what
 * the row shows under itself, read when the person opens it. One counted
 * call, made once a row and kept by the list while it stays open.
 */
export async function openRow(id: string, file = false): Promise<ReactNode> {
  await requireSession();
  const key = String(id).slice(0, 600);
  return file ? <RowFile id={key} /> : <RowDocument id={key} />;
}

/**
 * The change that waits on a concept, as proposed, with its decision: for
 * its row's Proposed (proposed-switch.tsx). `back`: the list, that row open.
 */
export async function openProposed(id: string, request: string, back: string): Promise<ReactNode> {
  await requireSession();
  // Only a place in the dashboard comes back from a decision.
  const to = String(back).startsWith("/dashboard/") ? String(back).slice(0, 900) : "/dashboard";
  return (
    <ProposedChange
      id={String(id).slice(0, 600)}
      request={String(request).slice(0, 200)}
      back={to}
    />
  );
}
