/** Connect's install lines (site.ts): one MCP line per agent, each library's address one shell word, in zsh too. */

import { expect, test } from "vitest";
import { codingAgents, everyAgentCommands, MCP_URL, SKILLS_COMMAND, site } from "../src/lib/site";

test("any other agent: one line adds the MCP server to every agent at once", () => {
  expect(site.install).toBe("npx add-mcp https://librocat.com/mcp --name librocat -g");
});

test("the four coding agents, each adding the MCP server its own native way", () => {
  const [claude, codex, cursor, copilot] = codingAgents();
  expect(claude?.command).toBe(
    "claude mcp add --transport http --scope user librocat https://librocat.com/mcp",
  );
  expect(claude?.skills).toBeUndefined();
  expect(codex?.command).toBe("codex mcp add librocat --url https://librocat.com/mcp");
  expect(codex?.skills).toBe(SKILLS_COMMAND);

  // Cursor's install link: the server's entry, as base64 JSON.
  expect(cursor?.button?.label).toBe("Add to Cursor");
  expect(cursor?.button?.href).toBe(
    `cursor://anysphere.cursor-deeplink/mcp/install?name=librocat&config=${encodeURIComponent(btoa('{"url":"https://librocat.com/mcp"}'))}`,
  );
  expect(cursor?.config).toEqual({
    file: "~/.cursor/mcp.json",
    json: '{"mcpServers":{"librocat":{"url":"https://librocat.com/mcp"}}}',
  });
  expect(cursor?.skills).toBe(SKILLS_COMMAND);

  // VS Code's install link: the entry, URL-encoded JSON.
  expect(copilot?.button?.label).toBe("Install in VS Code");
  expect(copilot?.button?.href).toBe(
    `vscode:mcp/install?${encodeURIComponent('{"name":"librocat","type":"http","url":"https://librocat.com/mcp"}')}`,
  );
  expect(copilot?.config).toEqual({
    file: "~/.copilot/mcp-config.json",
    json: '{"mcpServers":{"librocat":{"type":"http","url":"https://librocat.com/mcp"}}}',
  });
  expect(copilot?.skills).toBeUndefined();
  expect(SKILLS_COMMAND).toBe("npx skills add laughinghermit/librocat -g");

  // No third-party helper for the four.
  expect(JSON.stringify(codingAgents())).not.toContain("add-mcp");
});

test("a coding agent at a self-hosted librocat's own address", () => {
  const self = "http://librocat.localhost:3737/mcp";
  const [claude, codex, cursor, copilot] = codingAgents(self);
  expect(claude?.command).toBe(`claude mcp add --transport http --scope user librocat ${self}`);
  expect(codex?.command).toBe(`codex mcp add librocat --url ${self}`);
  const config = new URL(cursor?.button?.href ?? "").searchParams.get("config") ?? "";
  expect(JSON.parse(atob(config))).toEqual({ url: self });
  expect(cursor?.config?.json).toContain(self);
  const entry = decodeURIComponent((copilot?.button?.href ?? "").split("?")[1] ?? "");
  expect(JSON.parse(entry)).toEqual({ name: "librocat", type: "http", url: self });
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
  expect(codingAgents(second)[1]?.command).toBe(`codex mcp add librocat --url "${second}"`);
  expect(everyAgentCommands("http://localhost:3000/mcp")[3]?.mcp).toBe(
    "bunx add-mcp http://localhost:3000/mcp --name librocat -g",
  );
});
