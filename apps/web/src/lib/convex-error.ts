// convex/errors.ts sends a failure's message as ConvexError data, because a
// production deployment redacts anything else to "Server Error". This reads it
// back out wherever the site shows or forwards a Convex failure.

import { ConvexError } from "convex/values";

/** What a request that never reached Convex says (Node's fetch failing on the network). */
export const UNREACHABLE = "librocat couldn't be reached. Please try again.";

/**
 * What a page from an outdated site deployment says when the backend no
 * longer takes its call: a tab stays on the deployment it loaded (Vercel's
 * skew protection), while the one Convex backend has moved on.
 */
export const UPDATED = "librocat was updated. Reload to continue.";

/**
 * A call the backend refused for its shape: arguments it no longer takes, or
 * a function it no longer has. Convex says so in development; a production
 * deployment redacts it to "Server Error" (see `requestId`).
 */
export function isSkewError(exc: unknown): boolean {
  const message = exc instanceof Error ? exc.message : String(exc);
  return /ArgumentValidationError|Could not find public function|not in the validator/.test(
    message,
  );
}

/**
 * "[Request ID: 1a2b] Server Error", Convex's redacted failure: the id, for
 * support, and that it said nothing more; null for any other message. Pure.
 */
export function requestId(message: string): string | null {
  const m = /^\s*\[Request ID: ([^\]]+)\]\s*Server Error\b/.exec(message);
  return m ? (m[1] ?? null) : null;
}

export function errorMessage(exc: unknown, fallback?: string): string {
  if (exc instanceof ConvexError && typeof exc.data === "string") return exc.data;
  if (exc instanceof TypeError && exc.message === "fetch failed") return UNREACHABLE;
  if (exc instanceof Error) return exc.message;
  return fallback ?? String(exc);
}
