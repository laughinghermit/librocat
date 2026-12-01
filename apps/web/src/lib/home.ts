/** Home's pure parts: when an agent last connected, in words, and the first-run steps. */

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

/** A first-run step: what it is, whether it's done, and where it's done. */
export type Step = { title: string; done: boolean; href: string; action: string };

/**
 * The three first steps, in order, each done from what the library holds:
 * an agent connected to it, a teammate on it, and a second agent (anyone's).
 * Null once all three are done: Home shows them no more. Pure.
 */
export function firstRunSteps({ agents, people }: { agents: number; people: number }) {
  const steps: Step[] = [
    {
      title: "Connect an agent",
      done: agents >= 1,
      href: "/dashboard/connect",
      action: "Connect",
    },
    {
      title: "Invite a teammate",
      done: people >= 2,
      href: "/dashboard/team",
      action: "Invite",
    },
    {
      title: "Connect a second agent",
      done: agents >= 2,
      href: "/dashboard/connect",
      action: "Connect",
    },
  ];
  return steps.every((s) => s.done) ? null : steps;
}

/** The agent apps on the library, each with how many of its agents use it, most first. Pure. */
export function appsOf(members: { agents: { app: string }[] }[]): { app: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const m of members)
    for (const a of m.agents) counts.set(a.app, (counts.get(a.app) ?? 0) + 1);
  return [...counts]
    .map(([app, count]) => ({ app, count }))
    .sort((a, b) => b.count - a.count || a.app.localeCompare(b.app));
}
