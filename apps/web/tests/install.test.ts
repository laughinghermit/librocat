/** Connect's install lines (site.ts): one MCP line per agent, each library's address one shell word, in zsh too. */

import { expect, test } from "vitest";
import { codingAgents, everyAgentCommands, MCP_URL, SKILLS_COMMAND, site } from "../src/lib/site";

test("the hero's one line adds the MCP server to every agent", () => {
  expect(site.install).toBe("npx add-mcp https://librocat.com/mcp --name librocat -g");
});

test("the four coding agents, each adding the MCP server its own way", () => {
  expect(codingAgents().map((c) => [c.agent, c.steps])).toEqual([
    [
      "Claude Code",
      ["claude mcp add --transport http --scope user librocat https://librocat.com/mcp"],
    ],
    ["Codex", ["codex mcp add librocat --url https://librocat.com/mcp", SKILLS_COMMAND]],
    [
      "Cursor",
      ["npx add-mcp https://librocat.com/mcp --name librocat -g -a cursor", SKILLS_COMMAND],
    ],
    ["GitHub Copilot", ["npx add-mcp https://librocat.com/mcp --name librocat -g -a vscode"]],
  ]);
  expect(SKILLS_COMMAND).toBe("npx skills add laughinghermit/librocat -g");
});

test("a coding agent at a self-hosted librocat's own address", () => {
  const steps = codingAgents("https://kb.example.com/mcp").map((c) => c.steps[0]);
  expect(steps[0]).toBe(
    "claude mcp add --transport http --scope user librocat https://kb.example.com/mcp",
  );
  expect(steps[1]).toBe("codex mcp add librocat --url https://kb.example.com/mcp");
});

test("every agent at once: MCP + Skills, one tab per package manager", () => {
  expect(everyAgentCommands()[0]).toEqual({
    pm: "npm",
    mcp: "npx add-mcp https://librocat.com/mcp --name librocat -g",
    skills: "npx skills add laughinghermit/librocat -g",
  });
  expect(everyAgentCommands().map((t) => t.skills)).toEqual([
    "npx skills add laughinghermit/librocat -g",
    "pnpm dlx skills add laughinghermit/librocat -g",
    "yarn dlx skills add laughinghermit/librocat -g",
    "bunx skills add laughinghermit/librocat -g",
  ]);
});

test("at a library's own address: the address quoted", () => {
  // zsh reads an unquoted `?` as a pattern and stops: "no matches found".
  const second = `${MCP_URL}?library=acme`;
  expect(everyAgentCommands(second)[0]?.mcp).toBe(`npx add-mcp "${second}" --name librocat -g`);
  expect(codingAgents(second)[1]?.steps[0]).toBe(`codex mcp add librocat --url "${second}"`);
  expect(everyAgentCommands("http://localhost:3000/mcp")[3]?.mcp).toBe(
    "bunx add-mcp http://localhost:3000/mcp --name librocat -g",
  );
});
