// A tab stays on the site deployment it loaded (Vercel's skew protection),
// but every deployment shares one Convex backend. When the backend has moved
// on, an older deployment's call can fail; this tells that apart from any
// other failure, so the page says to reload instead of "Server Error".

import { errorMessage, isSkewError, requestId, UPDATED } from "./convex-error";

/**
 * Whether this deployment is no longer production's current one: asked of
 * the production domain, which a server-side request reaches at its current
 * deployment (no tab pins it). Only on Vercel production, and only after a
 * call failed, so it costs nothing while all is well. False when unsure.
 */
export async function outdated(): Promise<boolean> {
  const mine = process.env.VERCEL_DEPLOYMENT_ID;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!mine || !host || process.env.VERCEL_ENV !== "production") return false;
  try {
    const res = await fetch(`https://${host}/api/deployment`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    const { id } = (await res.json()) as { id?: unknown };
    return typeof id === "string" && id !== mine;
  } catch {
    return false;
  }
}

/** What a failed Convex call shows: UPDATED when the site is behind the backend, else its message. */
export async function failure(exc: unknown): Promise<string> {
  if (isSkewError(exc)) return UPDATED;
  const message = errorMessage(exc);
  if (requestId(message) && (await outdated())) return UPDATED;
  return message;
}
