"use server";

import type { ReactNode } from "react";
import type { Panel } from "@/components/detail-panel";
import { ProposedChange } from "@/components/request-view";
import { conceptPanel, filePanel } from "@/components/row-document";
import { requireSession } from "@/lib/require-session";

/**
 * A row's details (a concept, or a kept file), for the panel beside its
 * list (detail-panel.tsx), read when the person opens the row. One counted
 * call, made once a row and kept by the list for the session.
 */
export async function openRow(id: string, file = false): Promise<Panel> {
  await requireSession();
  const key = String(id).slice(0, 600);
  return file ? await filePanel(key) : await conceptPanel(key);
}

/**
 * The change that waits on a concept, as proposed, with its decision: for
 * its panel's Proposed (proposed-switch.tsx). `back`: the list, that row open.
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
