/**
 * Home's words and the MCP `status` tool's team (convex/home.ts,
 * src/lib/home.ts): what a row of Needs you is called and where it opens,
 * each person's agents, the plan's one line, and what an agent reads of its
 * team by its person's role.
 */

import { describe, expect, test } from "vitest";
import { creditsForAgent, needsTitle, type TeamMember, teamForAgent } from "../convex/home";
import { agentLine, agentsOf, lastConnected, needsHref, planLine } from "../src/lib/home";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 1, 12);

const member = (over: Partial<TeamMember>): TeamMember => ({
  userId: "u",
  name: null,
  email: "someone@example.com",
  role: "editor",
  you: false,
  owner: false,
  paused: false,
  agents: [],
  ...over,
});

const team: TeamMember[] = [
  member({
    userId: "a",
    name: "Ada",
    email: "ada@example.com",
    role: "admin",
    owner: true,
    agents: [{ app: "Claude Code", usedAt: NOW - DAY, connectedAt: NOW - 9 * DAY }],
  }),
  member({
    userId: "b",
    name: null,
    email: "bo@example.com",
    role: "editor",
    agents: [
      { app: "Grok Build", usedAt: NOW, connectedAt: NOW - 2 * DAY },
      { app: "Codex", usedAt: null, connectedAt: NOW - DAY },
    ],
  }),
];

describe("Home's Needs you", () => {
  const titles = { "ops/deploy": "Deploying the site" };
  test("a row is called by its concept's title, a new concept by its own, a tag pair as itself", () => {
    expect(needsTitle({ kind: "edit", subject: "ops/deploy" }, titles)).toBe("Deploying the site");
    expect(needsTitle({ kind: "stale", subject: "ops/gone" }, titles)).toBe("ops/gone");
    expect(
      needsTitle(
        { kind: "add", subject: "ops/freeze", change: { title: "Deploy freeze" } },
        titles,
      ),
    ).toBe("Deploy freeze");
    expect(needsTitle({ kind: "add", subject: "ops/freeze" }, titles)).toBe("ops/freeze");
    expect(needsTitle({ kind: "synonym", subject: "k8s", target: "kubernetes" }, titles)).toBe(
      "k8s → kubernetes",
    );
  });

  test("a change request opens its own page; the rest open Needs you", () => {
    expect(needsHref({ id: "p1", change: true })).toBe("/dashboard/libro/p1");
    expect(needsHref({ id: "p2", change: false })).toBe("/dashboard/review");
  });
});

describe("status's team, by role", () => {
  test("an Admin's agent reads everyone's email and agents", () => {
    const seen = teamForAgent(team, true);
    expect(seen.people).toBe(2);
    expect(seen.agents).toBe(3);
    expect(seen.members[0]).toEqual({
      name: "Ada",
      email: "ada@example.com",
      role: "admin",
      agents: [{ app: "Claude Code", last_connected: "2026-11-30" }],
    });
    expect(seen.members[1]).toMatchObject({ name: "bo@example.com", email: "bo@example.com" });
    expect(seen.members[1]).toMatchObject({
      agents: [
        { app: "Grok Build", last_connected: "2026-12-01" },
        { app: "Codex", last_connected: null },
      ],
    });
  });

  test("an Editor's agent reads its own entry, and of the others counts, never an email", () => {
    const mine = team.map((m) => ({ ...m, you: m.userId === "b" }));
    const seen = teamForAgent(mine, false);
    expect(seen.members[0]).toEqual({ name: "Ada", role: "admin", agents: 1 });
    expect(seen.members[1]).toMatchObject({ you: true, email: "bo@example.com" });
    expect(JSON.stringify(seen.members[0])).not.toContain("@");
    // A teammate who gave no name isn't named by their email.
    const asReader = teamForAgent(
      team.map((m) => ({ ...m, you: m.userId === "a" })),
      false,
    );
    expect(asReader.members[1]).toEqual({ name: "A teammate", role: "editor", agents: 2 });
  });

  test("pay-as-you-go's money is an Admin's agent's only", () => {
    const credits = {
      period: "2026-12",
      included: 500,
      used: 120,
      remaining: 380,
      overage: 0,
      pay_as_you_go: true,
      overage_cents: 0,
      cap_cents: 5000,
    };
    expect(creditsForAgent(credits, true)).toBe(credits);
    expect(creditsForAgent(credits, false)).toEqual({
      period: "2026-12",
      included: 500,
      used: 120,
      remaining: 380,
    });
  });
});

describe("Home", () => {
  test("last connected, in words", () => {
    expect(lastConnected(null, NOW)).toBe("not yet");
    expect(lastConnected(NOW - 60_000, NOW)).toBe("today");
    expect(lastConnected(NOW - DAY, NOW)).toBe("yesterday");
    expect(lastConnected(NOW - 5 * DAY, NOW)).toMatch(/^Nov 26/);
  });

  test("a person's agents: their apps, each once, and when the latest last connected", () => {
    expect(agentsOf(team[1].agents, NOW)).toEqual({ apps: "Grok Build, Codex", last: "today" });
    expect(agentsOf(team[0].agents, NOW)).toEqual({ apps: "Claude Code", last: "yesterday" });
    expect(agentsOf([{ app: "Codex", usedAt: null }], NOW)).toEqual({ apps: "Codex", last: null });
    expect(agentsOf([], NOW)).toEqual({ apps: "No agent yet", last: null });
    expect(
      agentsOf(
        [
          { app: "Grok Build", usedAt: NOW },
          { app: "Grok Build", usedAt: NOW - DAY },
        ],
        NOW,
      ).apps,
    ).toBe("Grok Build");
  });

  test("the plan in one plain line, which warns from 80% of a limit", () => {
    const ws = {
      plan: "free",
      usage: { concepts: 120, maxConcepts: 1000 },
      indexCredits: { used: 40, included: 200 },
    };
    expect(planLine(ws)).toEqual({
      text: "Free plan. 120 of 1,000 concepts, 40 of 200 credits used.",
      near: false,
    });
    expect(planLine({ ...ws, indexCredits: null }).text).toBe(
      "Free plan. 120 of 1,000 concepts used.",
    );
    expect(planLine({ ...ws, usage: { concepts: 800, maxConcepts: 1000 } }).near).toBe(true);
    expect(planLine({ ...ws, indexCredits: { used: 170, included: 200 } }).near).toBe(true);
  });

  test("a connected agent's line in Settings › Team says whose it is and its use, in words", () => {
    const a = {
      you: true,
      person: "Ada",
      library: "Acme",
      usedAt: NOW,
      connectedAt: Date.UTC(2026, 10, 20),
    };
    expect(agentLine(a, NOW)).toBe("Yours, in Acme. Used today, connected Nov 20.");
    expect(
      agentLine({ ...a, you: false, usedAt: null, connectedAt: null, library: null }, NOW),
    ).toBe("Ada's. Not used yet.");
  });
});
