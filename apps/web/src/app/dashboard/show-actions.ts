"use server";

import { consumeShown, getShown } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

/** The dashboard went where an agent's "show" pointed: clear the pointer. */
export async function shownSeen(at: number) {
  await requireSession();
  await consumeShown(Number(at));
}

/** Whether an agent asked this dashboard to show a place since the page loaded: asked when the tab comes back. */
export async function shownNow() {
  await requireSession();
  return (await getShown()).data ?? null;
}
