/** The public site, signed out: the landing page, Connect, the legal pages, and the sign-in pages. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";

test("the landing page says what librocat is and how to start", async ({ app, screen }) => {
  await app.open("/");
  await expect(screen.getByRole("heading", { level: 1 })).toContainText(
    "shared knowledge base for AI agents",
  );
  // The coding agents, the way in: one tab each.
  await expect(
    screen.getByText(
      /Switch between Claude Code, Codex, Grok Build, and Copilot and keep your context/,
    ),
  ).toBeVisible();
  await expect(
    screen.getByText(
      "claude mcp add --transport http --scope user librocat https://librocat.com/mcp",
    ),
  ).toBeVisible();
  await screen.getByRole("tab", "Codex").tap();
  await expect(
    screen.getByText("codex mcp add librocat --url https://librocat.com/mcp"),
  ).toBeVisible();
  await screen.getByRole("tab", "Grok Build").tap();
  await expect(
    screen.getByText("grok mcp add --transport http librocat https://librocat.com/mcp"),
  ).toBeVisible();
  // VS Code: the entry for its config file.
  await screen.getByRole("tab", "GitHub Copilot").tap();
  await expect(screen.getByText("Add this to ~/.copilot/mcp-config.json:")).toBeVisible();
  await expect(
    screen.getByText(
      '{"mcpServers":{"librocat":{"type":"http","url":"https://librocat.com/mcp"}}}',
    ),
  ).toBeVisible();
  // Another agent finds every way to connect; or self-host it.
  await expect(screen.getByRole("link", "See every way to connect")).toBeVisible();
  await expect(screen.getByRole("link", "self-host it")).toBeVisible();
  // How it works, then the three promises, a section each.
  await expect(screen.getByRole("heading", "Three steps. Under a minute.")).toBeVisible();
  for (const promise of [
    "Change agents, keep your memory",
    "Your whole team, in sync",
    "Libro keeps it current",
  ]) {
    await expect(screen.getByRole("heading", promise)).toBeVisible();
  }
  await screen.getByRole("link", "Pricing", { visible: true }).first().tap();
  await expect(screen.getByRole("heading", "Pricing")).toBeVisible();
  // Under the plans: or run it yourself, free.
  await expect(screen.getByText(/Or run it on your own computer: free/)).toBeVisible();
  await expect(screen.getByRole("link", "Self-host it")).toBeVisible();
  await expect(screen.getByText(/Sales tax or VAT is added at checkout/)).toBeVisible();
});

test("every other public page opens with its heading", async ({ app, screen }) => {
  for (const [path, heading] of [
    ["/terms", /Terms/],
    ["/privacy", /Privacy/],
    ["/security", /Security/],
    ["/disclaimer", /Disclaimer/],
    ["/about", /About|librocat/],
    ["/sign-in", /^Welcome back$/],
    ["/sign-up", /^Create your account$/],
    ["/reset-password", /^Reset your password$/],
  ] as const) {
    await app.open(path);
    await expect(screen.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
});

test("every way to connect, in public: coding agents, every agent at once, desktop agents", async ({
  app,
  screen,
}) => {
  await app.open("/connect");
  await expect(screen.getByRole("heading", { level: 1 })).toContainText("Connect an agent");
  // Led by the one line every agent takes.
  await expect(screen.getByRole("heading", "One line, every agent")).toBeVisible();
  await expect(
    screen.getByText(
      "claude mcp add --transport http --scope user librocat https://librocat.com/mcp",
    ),
  ).toBeVisible();
  // Any other agent, every one at once, by package manager: MCP + Skills.
  await screen.getByRole("tab", "bun").tap();
  await expect(
    screen.getByText("bunx add-mcp https://librocat.com/mcp --name librocat -g"),
  ).toBeVisible();
  await expect(screen.getByText("bunx skills add laughinghermit/librocat -g")).toBeVisible();
  await screen.getByRole("tab", "ChatGPT Desktop").tap();
  await expect(screen.getByText(/Settings › MCP servers › Add server/)).toBeVisible();
});
