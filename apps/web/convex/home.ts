/**
 * Home, the dashboard's first screen, and what the MCP `status` tool says
 * of the same people: who is on the library, each person's connected agents
 * and when each last reached it, and what waits for a person. Every read is
 * by an index and bounded by what it returns (members, agents, the open
 * shelf), and Home is one counted call (metered.ts).
 */

import type { Doc } from "./_generated/dataModel";
import { mutation, type QueryCtx } from "./_generated/server";
import { appLabel } from "./apps";
import { surfaced } from "./errors";
import { pausedIn, type Role } from "./membership";
import { metered } from "./metered";
import { isChangeKind, OPEN_COUNTED, openChanges, openProposals, titlesOf } from "./model";
import { peopleOf } from "./people";
import { authUserId, requireWorkspace } from "./workspaces";

/** The most members, and agents, a library's team is read for. */
const MEMBERS_MAX = 500;
const AGENTS_MAX = 200;
/** The most of what needs a person that Home lists: the rest are one click away, in Needs you. */
export const NEEDS_LISTED = 5;

/** A connected agent: its app (Claude Code, Grok Build, ...) and when it last reached the library. */
export type TeamAgent = { app: string; usedAt: number | null; connectedAt: number };

/** A person on the library, with their agents there. */
export type TeamMember = {
  userId: string;
  /** The name they gave, when it says more than their email does; else null. */
  name: string | null;
  email: string | null;
  role: Role;
  you: boolean;
  owner: boolean;
  paused: boolean;
  agents: TeamAgent[];
};

/**
 * The people on a library and each one's agents that reach it (an agent's
 * row names the library its calls last reached, convex/agents.ts), each
 * person's agents last used first. Owner first, then by name.
 */
export async function teamOf(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  viewer: string | null,
): Promise<TeamMember[]> {
  const rows = await ctx.db
    .query("members")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .take(MEMBERS_MAX);
  const agents = await ctx.db
    .query("agents")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .take(AGENTS_MAX);
  const people = await peopleOf(
    ctx,
    rows.map((m) => m.userId),
  );
  const byUser = new Map<string, TeamAgent[]>();
  for (const a of agents) {
    const list = byUser.get(a.userId) ?? [];
    list.push({ app: appLabel(a.name), usedAt: a.usedAt ?? null, connectedAt: a.connectedAt });
    byUser.set(a.userId, list);
  }
  return rows
    .map((m) => {
      const person = people.get(m.userId);
      const owner = m.userId === ws.ownerId;
      const paused = pausedIn(ws, m.userId);
      const given = person?.name.trim();
      return {
        userId: m.userId,
        name: given && given !== person?.email ? given : null,
        email: person?.email ?? null,
        role: (owner || m.role === "admin"
          ? "admin"
          : m.role === "reader"
            ? "reader"
            : "editor") as Role,
        you: m.userId === viewer,
        owner,
        paused,
        // A paused person's agents don't reach it (membership.ts pausedIn).
        agents: paused
          ? []
          : (byUser.get(m.userId) ?? []).sort(
              (a, b) => (b.usedAt ?? b.connectedAt) - (a.usedAt ?? a.connectedAt),
            ),
      };
    })
    .sort(
      (a, b) =>
        Number(b.owner) - Number(a.owner) ||
        (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? ""),
    );
}

/** A row of Home's Needs you: what it's about, its kind, and whether it's a change request. */
export type NeedsItem = {
  id: string;
  kind: Doc<"proposals">["kind"];
  title: string;
  change: boolean;
};

/**
 * What Home calls a row: a tag pair as itself ("k8s → kubernetes"), a new
 * concept by the title its agent gave it, any other by its concept's title,
 * else its id. Pure.
 */
export function needsTitle(
  p: Pick<Doc<"proposals">, "kind" | "subject" | "target" | "change">,
  titles: Record<string, string>,
): string {
  if (p.kind === "synonym") return `${p.subject} → ${p.target ?? ""}`;
  if (p.kind === "add") return p.change?.title || p.subject;
  return titles[p.subject] ?? p.subject;
}

/**
 * What waits for a person: change requests and Libro's shelf (its other
 * proposals), counted up to OPEN_COUNTED each, and the first NEEDS_LISTED,
 * change requests first, each with its title.
 */
export async function needsOf(ctx: QueryCtx, ws: Doc<"workspaces">) {
  const changes = await openChanges(ctx, ws._id);
  const shelf = await openProposals(ctx, ws._id);
  const first = [...changes, ...shelf].slice(0, NEEDS_LISTED);
  const titles = await titlesOf(
    ctx,
    ws._id,
    first.filter((p) => p.kind !== "synonym" && p.kind !== "add").map((p) => p.subject),
  );
  return {
    count: changes.length + shelf.length,
    capped: changes.length >= OPEN_COUNTED || shelf.length >= OPEN_COUNTED,
    items: first.map(
      (p): NeedsItem => ({
        id: p._id,
        kind: p.kind,
        title: needsTitle(p, titles),
        change: isChangeKind(p.kind),
      }),
    ),
  };
}

/** Home in one counted call: the team and its agents, and what needs you. */
export const home = mutation({
  args: {},
  handler: async (ctx) => {
    const ws = await requireWorkspace(ctx);
    const me = await authUserId(ctx);
    return await metered(ctx, ws, (c) =>
      surfaced(async () => {
        const team = await teamOf(c, ws, me);
        return {
          // Their emails, as Settings › Team shows every member (convex/team.ts overview).
          members: team.map(({ userId: _, ...m }) => m),
          needs: await needsOf(c, ws),
        };
      }),
    );
  },
});

/** "2026-11-30": a day, for an agent to read; null for an agent not used yet. */
const day = (at: number | null) => (at ? new Date(at).toISOString().slice(0, 10) : null);

/**
 * The team as the MCP `status` tool tells it to an agent. An Admin's agent
 * reads every person, with their email and each agent's app and last
 * connection; a Reader's or Editor's reads its own person in full, and of
 * the others only their name (never an email), role, and how many agents
 * they have. Pure.
 */
export function teamForAgent(team: TeamMember[], admin: boolean) {
  const agentsOf = (m: TeamMember) =>
    m.agents.map((a) => ({ app: a.app, last_connected: day(a.usedAt) }));
  return {
    people: team.length,
    agents: team.reduce((n, m) => n + m.agents.length, 0),
    members: team.map((m) =>
      admin || m.you
        ? {
            name: m.name ?? m.email ?? "A teammate",
            ...(m.email ? { email: m.email } : {}),
            role: m.role,
            ...(m.you ? { you: true } : {}),
            ...(m.paused ? { paused: true } : {}),
            agents: agentsOf(m),
          }
        : {
            // Never their email, when they gave no name.
            name: m.name ?? "A teammate",
            role: m.role,
            ...(m.paused ? { paused: true } : {}),
            agents: m.agents.length,
          },
    ),
  };
}

/** The money in Libro's credits (pay-as-you-go), which only an Admin's agent reads. Pure. */
export function creditsForAgent<
  C extends { period: string; included: number; used: number; remaining: number },
>(credits: C, admin: boolean): Pick<C, "period" | "included" | "used" | "remaining"> & Partial<C> {
  if (admin) return credits;
  const { period, included, used, remaining } = credits;
  return { period, included, used, remaining } as Pick<
    C,
    "period" | "included" | "used" | "remaining"
  > &
    Partial<C>;
}
