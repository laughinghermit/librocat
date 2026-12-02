"use server";

import { fetchMutation } from "convex/nextjs";
import { ConvexError } from "convex/values";
import { revalidatePath } from "next/cache";
import { getToken } from "@/lib/auth-server";
import { api } from "../../../convex/_generated/api";

// "Request a change": a person's sentence, left on a concept or a folder
// for the library's agents (convex/notes.ts). The next agent connected
// reads it, writes the change as a change request, and it comes back under
// Approve changes. Nothing is edited here.

export type Asked = { ok: true } | { ok: false; error: string };

/** Leave the note on one concept (`id`) or one folder (`dir`). */
export async function askChange(
  target: { id: string } | { dir: string },
  text: string,
): Promise<Asked> {
  try {
    const token = await getToken();
    await fetchMutation(api.notes.ask, { ...target, text }, { token });
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof ConvexError && typeof e.data === "string"
          ? e.data
          : "That didn't go through. Please try again.",
    };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

/** Take a note back: whoever left it, or an Admin. */
export async function dismissNote(id: string): Promise<void> {
  try {
    const token = await getToken();
    await fetchMutation(api.notes.dismiss, { id }, { token });
  } catch {
    // Already closed, or not theirs: the list read again says how it stands.
  }
  revalidatePath("/dashboard", "layout");
}
