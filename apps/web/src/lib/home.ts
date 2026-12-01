/** Home's pure parts: each person's agents in a line, what a row of Needs you opens, and the plan's line. */

import { shortDate } from "./utils";

const DAY = 86_400_000;

/** "today", "yesterday", "Oct 20", or "not yet" (days in UTC, as shortDate). Pure. */
export function lastConnected(at: number | null, now = Date.now()): string {
  if (!at) return "not yet";
  const days = Math.floor(now / DAY) - Math.floor(at / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return shortDate(at);
}

/**
 * A person's agents on Home: their apps, each once, last used first
 * ("Claude Code, Grok Build"), and when the latest last connected ("today"),
 * null when none has yet. No agent: "No agent yet". Pure.
 */
export function agentsOf(
  agents: { app: string; usedAt: number | null }[],
  now = Date.now(),
): { apps: string; last: string | null } {
  if (agents.length === 0) return { apps: "No agent yet", last: null };
  const used = agents.map((a) => a.usedAt ?? 0);
  const latest = Math.max(...used);
  return {
    apps: [...new Set(agents.map((a) => a.app))].join(", "),
    last: latest > 0 ? lastConnected(latest, now) : null,
  };
}

/**
 * A connected agent in Settings › Team: whose it is, its library, and its
 * use, in plain words: "Yours, in Acme. Used today, connected Oct 20."
 * (days in UTC, as shortDate). Pure.
 */
export function agentLine(
  a: {
    you: boolean;
    person: string;
    library: string | null;
    usedAt: number | null;
    connectedAt: number | null;
  },
  now = Date.now(),
): string {
  const whose = `${a.you ? "Yours" : `${a.person}'s`}${a.library ? `, in ${a.library}` : ""}.`;
  const use = a.usedAt ? `Used ${lastConnected(a.usedAt, now)}` : "Not used yet";
  const since = a.connectedAt ? `, connected ${shortDate(a.connectedAt)}` : "";
  return `${whose} ${use}${since}.`;
}

/** Where a row of Home's Needs you opens: a change request its own page, the rest Needs you. Pure. */
export function needsHref(item: { id: string; change: boolean }): string {
  return item.change ? `/dashboard/libro/${item.id}` : "/dashboard/review";
}

const n = (x: number) => x.toLocaleString("en-US");
const PLAN_NAME: Record<string, string> = { free: "Free", individual: "Individual", team: "Team" };

/** From this much of a limit, Home's plan line turns to a warning (the banner takes over at 95%). */
export const NEAR_LIMIT = 0.8;

/**
 * Home's one line on the plan, in plain words: "Free plan. 120 of 1,000
 * concepts, 40 of 200 credits used.", and whether a limit is near. Pure.
 */
export function planLine(ws: {
  plan: string;
  usage: { concepts: number; maxConcepts: number };
  indexCredits: { used: number; included: number } | null;
}): { text: string; near: boolean } {
  const { concepts, maxConcepts } = ws.usage;
  const credits = ws.indexCredits;
  const used = [
    `${n(concepts)} of ${n(maxConcepts)} concepts`,
    credits && `${n(credits.used)} of ${n(credits.included)} credits`,
  ]
    .filter(Boolean)
    .join(", ");
  const text = `${PLAN_NAME[ws.plan] ?? ws.plan} plan. ${used} used.`;
  const near =
    concepts >= maxConcepts * NEAR_LIMIT ||
    (credits !== null && credits.included > 0 && credits.used >= credits.included * NEAR_LIMIT);
  return { text, near };
}
