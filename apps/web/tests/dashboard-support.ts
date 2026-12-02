/**
 * What the dashboard suites share (dashboard*.e2e.test.ts): fixture users
 * signed in as an approved agent and as their person, against a running
 * Convex deployment (LIBROCAT_E2E=1 on it).
 */

import { ConvexHttpClient } from "convex/browser";
import { test } from "vitest";
import { api } from "../convex/_generated/api";
import { runDev as runDevJson } from "./e2e-dev";

export { runDevJson };

export const url = process.env.LIBROCAT_E2E_CONVEX_URL;
export const run = url ? test : test.skip;

/** An internal dev.ts function on the local deployment (e2e-dev.ts). */
export function runDev(fn: string, args: Record<string, unknown>): void {
  runDevJson(fn, args);
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A concept's history, from its dashboard page (convex/dashboard.ts). */
export async function historyOf(client: ConvexHttpClient, args: { id: string }) {
  const page = await client.mutation(api.dashboard.concept, args);
  if (!page.history) throw new Error(`no concept ${args.id}`);
  return page.history;
}

/** Each fixture's own dashboard token, for what only a person does (identity.ts personId). */
const persons = new WeakMap<ConvexHttpClient, ConvexHttpClient>();

/**
 * A fresh fixture user, signed in the way an approved agent is; `person`
 * gives the same user's dashboard token, which an agent's can't stand in for.
 */
export function signIn(client: ConvexHttpClient, label: string) {
  const email = `e2e-${label}-${Date.now()}@example.com`;
  const fixture = runDevJson("dev:issueTestAccessToken", { email }) as {
    token: string;
    userId: string;
  };
  client.setAuth(fixture.token);
  const own = new ConvexHttpClient(url as string);
  own.setAuth(runDevJson("dev:issueTestAccessToken", { email, person: true }).token);
  persons.set(client, own);
  return { ...fixture, email };
}

/** The person behind a signed-in fixture, on the dashboard. */
export function person(client: ConvexHttpClient): ConvexHttpClient {
  const own = persons.get(client);
  if (!own) throw new Error("not a signIn fixture");
  return own;
}
