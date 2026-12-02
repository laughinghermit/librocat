/** The public site, signed out: the landing page, Connect, the legal pages, and the sign-in pages. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";

test("the landing page says what librocat is, how to connect, and the plans", async ({
  app,
  screen,
}) => {
  await app.open("/");
  await expect(screen.getByRole("heading", { level: 1 })).toContainText(
    "shared knowledge base for AI agents",
  );
  // The way in: one tab per coding agent, each its command.
  await expect(screen.getByText(/^claude mcp add .*https:\/\/librocat\.com\/mcp$/)).toBeVisible();
  await screen.getByRole("tab", "Codex").tap();
  await expect(screen.getByText(/^codex mcp add .*https:\/\/librocat\.com\/mcp$/)).toBeVisible();
  // A copy button copies, or says it could not (a bug bash finding).
  await screen.getByRole("button", "Copy").first().tap();
  await expect(screen.getByText(/Copied to clipboard|Could not copy/).first()).toBeVisible();
  await expect(screen.getByRole("link", "See every way to connect")).toBeVisible();
  await screen.getByRole("link", "Pricing", { visible: true }).first().tap();
  await expect(screen.getByRole("heading", "Pricing")).toBeVisible();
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
  await expect(screen.getByText(/^claude mcp add .*https:\/\/librocat\.com\/mcp$/)).toBeVisible();
  await screen.getByRole("tab", "bun").tap();
  await expect(screen.getByText(/^bunx add-mcp https:\/\/librocat\.com\/mcp/)).toBeVisible();
  await screen.getByRole("tab", "ChatGPT Desktop").tap();
  await expect(screen.getByText(/Settings › MCP servers › Add server/)).toBeVisible();
});
