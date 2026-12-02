"use server";

import type { ReactNode } from "react";
import { ProposedChange } from "@/components/request-view";
import { requireSession } from "@/lib/require-session";

/**
 * The change that waits on a concept, as proposed, with its decision: for
 * its document's Proposed (proposed-switch.tsx). `back`: the concept's address.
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
