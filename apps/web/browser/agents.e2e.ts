/** Connect an agent, and a second library: create one and switch to it. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { runDev, signIn } from "./support.ts";

test("Connect shows the MCP address and the commands", async ({ app, screen, browser }) => {
  await signIn(browser, "connect", "free");
  await app.open("/dashboard/connect");
  await expect(screen.getByRole("heading", "Connect an agent")).toBeVisible();
  // The four coding agents, each its own way in, at this site's address:
  // librocat.com when hosted, the local site here.
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  // Grok Build: its CLI, or its desktop app's config file.
  await screen.getByRole("tab", "Grok Build").tap();
  await expect(screen.getByText(/^grok mcp add --transport http librocat \S+\/mcp$/)).toBeVisible();
  await expect(
    screen.getByText("Or in the Grok Build desktop app, add this to ~/.cursor/mcp.json:"),
  ).toBeVisible();
  await expect(
    screen.getByText(/^\{"mcpServers":\{"librocat":\{"url":"\S+\/mcp"\}\}\}$/),
  ).toBeVisible();
  await screen.getByRole("tab", "GitHub Copilot").tap();
  await expect(screen.getByText("Add this to ~/.copilot/mcp-config.json:")).toBeVisible();
  await expect(
    screen.getByText(/^\{"mcpServers":\{"librocat":\{"type":"http","url":"\S+\/mcp"\}\}\}$/),
  ).toBeVisible();
  // The desktop agents, each its own app: the address as a connector.
  await screen.getByRole("tab", "Desktop").tap();
  await expect(screen.getByText(/^\S+\/mcp$/).first()).toBeVisible();
  await expect(
    screen.getByText(/Customize › Connectors › \+ Add › Add custom connector/),
  ).toBeVisible();
  await expect(screen.getByText(/Claude loads librocat's skills with the connector/)).toBeVisible();
  await expect(screen.getByText(/Settings › MCP servers › Add server/)).toBeVisible();
  await expect(screen.getByText(/ask it to add this address/)).toBeVisible();
  // Any other agent: the address, or every one at once: MCP + Skills.
  await screen.getByRole("tab", "Any agent").tap();
  await expect(screen.getByText(/^\S+\/mcp$/).first()).toBeVisible();
  await expect(screen.getByText(/^npx add-mcp \S+\/mcp --name librocat -g$/)).toBeVisible();
  await expect(screen.getByText("npx skills add laughinghermit/librocat -g")).toBeVisible();
  // The page is Home's panel, out of the bar.
  await expect(screen.getByRole("link", "Library")).toHaveAttribute("aria-current", "page");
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
  await screen.getByRole("tab", "Any agent").tap();
  await expect(screen.getByText(/^npx add-mcp \S+\/mcp --name librocat -g$/)).toBeVisible();
  await expect(screen.getByText(/library=/)).toBeHidden();
  // The sign-in's consent page asks which library, the open one checked.
  await app.open("/consent?client_id=e2e-no-such-client&scope=openid");
  await expect(screen.getByText(/one of your libraries/)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("radio", "Client work")).toBeChecked();
  await expect(screen.getByRole("radio", "My library")).toBeVisible();
  await app.open("/dashboard/settings");
  await screen.getByRole("button", /Client work/).tap();
  // Each library in the menu says its plan and your role there.
  await expect(screen.getByRole("menuitem", /^My library\s*Individual\s*Owner/)).toBeVisible();
  await screen.getByRole("menuitem", /^My library/).tap();
  await expect(screen.getByRole("button", /My library/)).toBeVisible({ timeout: 10_000 });
  await app.open("/dashboard/connect");
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible({ timeout: 10_000 });
});

test("Settings › Team lists your agent: its app, yours, its library, and its use today, with Disconnect", {
  session: "library",
}, async ({ app, screen }) => {
  await app.open("/dashboard/settings/team");
  await expect(screen.getByRole("heading", "Agents")).toBeVisible();
  await expect(screen.getByText(/^Yours, in .+\. Used today, connected /)).toBeVisible({
    timeout: 10_000,
  });
  await expect(screen.getByRole("button", "Disconnect")).toBeVisible();
  // Members lists the same person with the agent's app, last connected today.
  await expect(screen.getByText(/, last connected today\.$/).first()).toBeVisible();
});

test("Settings › Team lists five agents a page, and the next pages the rest", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "agents-pages", "free");
  runDev("dev:seedAgents", { userId: who.userId, workspaceId: who.workspaceId, count: 12 });
  // An old link to Connect's agents lands on them, in Settings › Team.
  await app.open("/dashboard/connect?tab=agents");
  await expect(browser).toHaveURL(/\/dashboard\/settings\/team/, { timeout: 10_000 });
  await expect(screen.getByText("Agent 05", { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(screen.getByText("Agent 06", { exact: true })).toBeHidden();
  // The pagination links are links (each has its page's address).
  await screen.getByRole("link", "Go to next page").tap();
  await expect(screen.getByText("Agent 10", { exact: true })).toBeVisible();
  await expect(screen.getByText("Agent 01", { exact: true })).toBeHidden();
  await screen.getByRole("link", "Go to next page").tap();
  await expect(screen.getByText("Agent 12", { exact: true })).toBeVisible();
  // Oldest first: none was used, so the first connected leads, from page 1.
  await screen.getByRole("button", "Oldest").tap();
  await expect(browser).toHaveURL(/sort=oldest/);
  await expect(screen.getByRole("button", "Oldest")).toHaveAttribute("aria-pressed", "true", {
    timeout: 10_000,
  });
  await expect(screen.getByText("Agent 12", { exact: true })).toBeVisible();
  await expect(screen.getByText("Agent 01", { exact: true })).toBeHidden();
});
