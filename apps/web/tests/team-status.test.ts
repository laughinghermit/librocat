/**
 * Home's at-a-glance numbers and the MCP `status` tool's team (convex/home.ts,
 * src/lib/home.ts): the week's changes counted, the first-run steps from real
 * data, and what an agent reads of its team by its person's role.
 */

import { THESAURUS_ID } from "@librocat/core/library";
import { describe, expect, test } from "vitest";
import { creditsForAgent, type TeamMember, teamForAgent, weekCounts } from "../convex/home";
import { appsOf, firstRunSteps, lastConnected } from "../src/lib/home";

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

describe("the week's changes", () => {
  const since = NOW - 7 * DAY;
  test("new, updated, and retired, without the thesaurus", () => {
    const docs = [
      { cid: "a", status: "stable", _creationTime: NOW - DAY },
      { cid: "b", status: "draft", _creationTime: NOW - 30 * DAY },
      { cid: "c", status: "deprecated", _creationTime: NOW - 30 * DAY },
      { cid: THESAURUS_ID, status: "stable", _creationTime: NOW - 30 * DAY },
    ];
    expect(weekCounts(docs, since, false)).toEqual({
      added: 1,
      updated: 1,
      retired: 1,
      capped: false,
    });
    expect(weekCounts([], since, true)).toEqual({ added: 0, updated: 0, retired: 0, capped: true });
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
  test("first-run steps are done from real data, and gone once all are", () => {
    const fresh = firstRunSteps({ agents: 0, people: 1 });
    expect(fresh?.map((s) => s.done)).toEqual([false, false, false]);
    expect(firstRunSteps({ agents: 1, people: 1 })?.map((s) => s.done)).toEqual([
      true,
      false,
      false,
    ]);
    expect(firstRunSteps({ agents: 2, people: 1 })?.map((s) => s.done)).toEqual([
      true,
      false,
      true,
    ]);
    expect(firstRunSteps({ agents: 2, people: 2 })).toBeNull();
  });

  test("last connected, in words", () => {
    expect(lastConnected(null, NOW)).toBe("not yet");
    expect(lastConnected(NOW - 60_000, NOW)).toBe("today");
    expect(lastConnected(NOW - DAY, NOW)).toBe("yesterday");
    expect(lastConnected(NOW - 5 * DAY, NOW)).toMatch(/^Nov 26/);
  });

  test("the agent apps, most used first", () => {
    expect(appsOf(team)).toEqual([
      { app: "Claude Code", count: 1 },
      { app: "Codex", count: 1 },
      { app: "Grok Build", count: 1 },
    ]);
  });
});
