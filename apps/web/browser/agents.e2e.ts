/** Connect an agent, and a second library: create one and switch to it. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { signIn } from "./support.ts";

test("Connect shows the MCP address and the commands", async ({ app, screen, browser }) => {
  await signIn(browser, "connect", "free");
  await app.open("/dashboard/connect");
  await expect(screen.getByRole("heading", "Connect an agent")).toBeVisible();
  // The four coding agents, each its own way in, at this site's address:
  // librocat.com when hosted, the local site here.
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  // One block to copy for the agent chosen; nothing else under it.
  await screen.getByRole("tab", "Grok Build").tap();
  await expect(screen.getByText(/^grok mcp add --transport http librocat \S+\/mcp$/)).toBeVisible();
  await screen.getByRole("tab", "GitHub Copilot").tap();
  await expect(screen.getByText("Add this to ~/.copilot/mcp-config.json:")).toBeVisible();
  await expect(
    screen.getByText(/^\{"mcpServers":\{"librocat":\{"type":"http","url":"\S+\/mcp"\}\}\}$/),
  ).toBeVisible();
  // Any other agent that uses MCP: the server's address, and the config most take.
  await screen.getByRole("tab", "Any other agent").tap();
  await expect(
    screen.getByText(/^Any agent that uses MCP: add the server at \S+\/mcp\./),
  ).toBeVisible();
  await expect(
    screen.getByText(/^\{"mcpServers":\{"librocat":\{"type":"http","url":"\S+\/mcp"\}\}\}$/),
  ).toBeVisible();
  // No desktop apps' steps, and nothing remembered.
  await expect(screen.getByRole("tab", "Desktop")).toBeHidden();
});

test("a person creates a second library and switches between them", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "libraries", "individual");
  await app.open("/dashboard/library/new");
  await expect(screen.getByRole("heading", "New library")).toBeVisible();
  await screen.getByLabel("Name").fill("Client work");
  await screen.getByRole("button", "Create library").tap();
  // A second library opens on Connect with every way in; the agent's
  // sign-in asks for its library, this one picked first (below).
  await expect(browser).toHaveURL(/\/dashboard\/connect/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Connect an agent")).toBeVisible({ timeout: 20_000 });
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  await screen.getByRole("tab", "Any other agent").tap();
  await expect(
    screen.getByText(/^Any agent that uses MCP: add the server at \S+\/mcp\./),
  ).toBeVisible();
  await expect(screen.getByText(/library=/)).toBeHidden();
  // The sign-in's consent page asks which library, the open one checked.
  await app.open("/consent?client_id=e2e-no-such-client&scope=openid");
  await expect(screen.getByText(/one of your libraries/)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("radio", "Client work")).toBeChecked();
  await expect(screen.getByRole("radio", "My library")).toBeVisible();
  await app.open("/dashboard/settings");
  await screen.getByRole("button", /Client work/).tap();
  // Each library in the menu says its plan and your role there; the open one is checked.
  await expect(screen.getByRole("menuitemradio", /^My library\s*Individual\s*Owner/)).toBeVisible();
  await expect(screen.getByRole("menuitemradio", /^Client work/)).toBeChecked();
  await expect(screen.getByRole("menuitemradio", /^My library/)).not.toBeChecked();
  await screen.getByRole("menuitemradio", /^My library/).tap();
  await expect(screen.getByRole("button", /My library/)).toBeVisible({ timeout: 10_000 });
});

test("Settings › Team lists your agent: its app, yours, its library, and its use today, with Disconnect", {
  session: "library",
}, async ({ app, screen }) => {
  await app.open("/dashboard/settings/team");
  await expect(screen.getByRole("heading", "Agents")).toBeVisible();
  // Its row: whose it is under its app, then its library, last use and connection.
  await expect(screen.getByText("Yours", { exact: true }).first()).toBeVisible({
    timeout: 10_000,
  });
  await expect(screen.getByRole("button", "Disconnect")).toBeVisible();
  // Members lists the same person with the agent's app, last connected today.
  await expect(screen.getByText(/, last connected today\.$/).first()).toBeVisible();
});
