/** Connect an agent, and a second library: create one and switch to it. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { signIn } from "./support.ts";

test("Connect shows the MCP address and the commands", async ({ app, screen, browser }) => {
  await signIn(browser, "connect", "free");
  await app.open("/dashboard/connect");
  // A page of Settings' kind: its name the heading, then three numbered steps.
  await expect(screen.getByRole("heading", "Connect", { level: 1 })).toBeVisible();
  await expect(screen.getByRole("heading", "Add librocat to your agent")).toBeVisible();
  await expect(screen.getByRole("heading", "Sign in")).toBeVisible();
  await expect(screen.getByRole("heading", "Try it")).toBeVisible();
  await expect(
    screen.getByText(
      "Save to librocat how we deploy: the steps, who approves, and how to roll back.",
    ),
  ).toBeVisible();
  await expect(screen.getByRole("link", "Settings › Team")).toBeVisible();
  // The four coding agents, each its own way in, at this site's address:
  // librocat.com when hosted, the local site here.
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  // One block to copy for the agent chosen.
  await screen.getByRole("tab", "Grok Build").tap();
  await expect(screen.getByText(/^grok mcp add --transport http librocat \S+\/mcp$/)).toBeVisible();
  await screen.getByRole("tab", "GitHub Copilot").tap();
  await expect(screen.getByText("Add this to ~/.copilot/mcp-config.json:")).toBeVisible();
  await expect(
    screen.getByText(/^\{"mcpServers":\{"librocat":\{"type":"http","url":"\S+\/mcp"\}\}\}$/),
  ).toBeVisible();
  // The desktop agents, as the public Connect lists them: the address as a connector.
  await screen.getByRole("tab", "Desktop agents").tap();
  await screen.getByRole("tab", "ChatGPT Desktop").tap();
  await expect(
    screen.getByText(
      "In the ChatGPT desktop app: Settings › MCP servers › Add server, then this address:",
    ),
  ).toBeVisible();
  // Any other agent: the one address, then every agent at once with a package manager.
  await screen.getByRole("tab", "Any other agent").tap();
  await expect(screen.getByText("Add this address as an MCP server in any agent.")).toBeVisible();
  await screen.getByRole("tab", "pnpm").tap();
  await expect(screen.getByText(/^pnpm dlx add-mcp \S+\/mcp --name librocat -g$/)).toBeVisible();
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
  await expect(screen.getByRole("heading", "Connect", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  await screen.getByRole("tab", "Any other agent").tap();
  await expect(screen.getByText("Add this address as an MCP server in any agent.")).toBeVisible();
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
