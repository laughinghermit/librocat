"use server";

import { fetchAction, fetchMutation } from "convex/nextjs";
import { revalidatePath } from "next/cache";
import { getToken } from "@/lib/auth-server";
import { errorMessage } from "@/lib/convex-error";
import { api } from "../../../../../convex/_generated/api";

/** convex/avatars.ts PICTURE_MAX_BYTES: refused here before it travels. */
const PICTURE_MAX_BYTES = 100 * 1024;

// Your own picture (Settings › Account; convex/avatars.ts). The browser
// crops and scales it first (components/profile-picture.tsx); Convex checks
// it again. Each returns what went wrong, for a toast, or null; the side
// bar's row and Team show the new picture once the dashboard re-renders.

/** Store the picture in the form's `picture` field as the signed-in person's. */
export async function uploadPicture(form: FormData): Promise<{ error: string | null }> {
  const file = form.get("picture");
  if (!(file instanceof Blob) || file.size === 0) return { error: "Choose a picture first." };
  if (file.size > PICTURE_MAX_BYTES) return { error: "Your picture must be 100 KB or less." };
  try {
    const token = await getToken();
    const bytes = await file.arrayBuffer();
    await fetchAction(api.avatars.upload, { bytes, contentType: file.type }, { token });
  } catch (e) {
    return { error: errorMessage(e, "Your picture couldn't be saved. Please try again.") };
  }
  revalidatePath("/dashboard", "layout");
  return { error: null };
}

/** Remove the signed-in person's picture: their initials show again. */
export async function removePicture(): Promise<{ error: string | null }> {
  try {
    const token = await getToken();
    await fetchMutation(api.avatars.remove, {}, { token });
  } catch (e) {
    return { error: errorMessage(e, "Your picture couldn't be removed. Please try again.") };
  }
  revalidatePath("/dashboard", "layout");
  return { error: null };
}
