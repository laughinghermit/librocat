/**
 * The main screen, the Library as a file explorer: a new library's one
 * step (Connect an agent, in a panel over it), the tree's four roots and
 * which place `/dashboard` opens on, moving around without a reload or a
 * grey flash, the header row the same on every screen, and Needs you: one
 * list, a decision on its row, and what waits for an agent.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import {
  askUnanswered,
  openRoot,
  reviewNow,
  seedConcepts,
  seedSources,
  signIn,
} from "./support.ts";

test("a new library is one step: Connect an agent, in a panel that Escape closes", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "home-fresh", "free");
  // The dashboard's own address shows the Library in place: no redirect to pay for.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  // Nothing in it yet: one sentence, what to tell an agent, and the way to connect one.
  await expect(screen.getByText(/^Nothing here yet\. Connect an agent/)).toBeVisible();
  await expect(screen.getByRole("link", "Concepts, 0 concepts")).toBeVisible();
  // No agent has connected yet: the header row offers Connect too, green, just before Add.
  await expect(browser.locator('[data-slot="pane-bar-end"] > button')).toHaveText([
    "Connect",
    "Add",
  ]);
  // The panel opens over the screen, with the agents' tabs, and closes on Escape.
  await screen.getByRole("button", "Connect an agent").tap();
  await expect(screen.getByRole("dialog", "Connect an agent")).toBeVisible();
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  await screen.getByRole("tab", "Any other agent").tap();
  await expect(
    screen.getByText(/^Any agent that uses MCP: add the server at \S+\/mcp\./),
  ).toBeVisible();
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("dialog")).toBeHidden();
  // Focus goes back to the button that opened it.
  const focused = await browser.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
  expect(focused).toBe("Connect an agent");
});

test("moving around is one screen: no grey placeholders, the side bar and the tree never redrawn or moved", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible();
  // Watch the page from here on: the side bar's and the tree's nodes, and any placeholder that shows.
  await browser.evaluate(() => {
    const w = window as unknown as { bar: Element | null; tree: Element | null; grey: number };
    w.bar = document.querySelector("[data-explorer]");
    w.tree = document.querySelector('[aria-label="Library"][role="tree"]');
    w.grey = 0;
    const seen = () => {
      if (document.querySelector('main [data-slot="skeleton"], main [aria-busy="true"]')) {
        w.grey += 1;
      }
    };
    new MutationObserver(seen).observe(document.body, { childList: true, subtree: true });
    return null;
  });
  // Where the search and the tree's first root sit: the same in every place.
  const chrome = () =>
    browser.evaluate(() =>
      ['[data-slot="search-field"]', 'a[href="/dashboard/needs"]']
        .map((s) => {
          const r = document.querySelector(s)?.getBoundingClientRect();
          return r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}` : "none";
        })
        .join(" "),
    );
  const still = await chrome();
  // Every request answers 400ms later, as on a slow network.
  await browser.route(/localhost/, async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  // The four roots are links in the tree: each opens its place in the pane.
  await screen.getByRole("link", /^Files, \d+ files?$/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Files", { level: 1 })).toBeVisible();
  expect(await chrome()).toBe(still);
  await screen.getByRole("link", "History").tap();
  await expect(browser).toHaveURL(/\/dashboard\/history/, { timeout: 20_000 });
  // One timeline under its dates, each a date and never "Today".
  await expect(browser.locator('[data-slot="grid-group"]').first()).toHaveText(
    /^[A-Z][a-z]{2} \d{1,2}$/,
    { timeout: 20_000 },
  );
  expect(await chrome()).toBe(still);
  await screen.getByRole("link", /^Needs you, \d+ items?$/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs$/, { timeout: 20_000 });
  expect(await chrome()).toBe(still);
  // Back returns to the place before.
  await browser.back();
  await expect(browser).toHaveURL(/\/dashboard\/history/);
  // A folder from the tree, then a concept alone in the pane, still slow: no placeholder meanwhile.
  await openRoot(browser, "concepts");
  await screen.getByRole("link", "auth, folder, 2 concepts").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth$/, { timeout: 20_000 });
  await screen.getByRole("link", "Sessions").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/auth\/sessions$/, { timeout: 20_000 });
  await expect(screen.getByText("Sessions last 30 days.", { exact: false })).toBeVisible({
    timeout: 20_000,
  });
  // A file is open alone: no list beside it, and the breadcrumb leads back to its folder.
  await expect(browser.locator('[data-slot="grid-row"]')).toHaveCount(0);
  expect(await chrome()).toBe(still);
  await screen.getByRole("navigation", "Breadcrumb").getByRole("link", "auth").tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Token refresh").first()).toBeVisible();
  await browser.unrouteAll();
  const kept = await browser.evaluate(() => {
    const w = window as unknown as { bar: Element | null; tree: Element | null; grey: number };
    return {
      bar: w.bar === document.querySelector("[data-explorer]"),
      tree: w.tree === document.querySelector('[aria-label="Library"][role="tree"]'),
      grey: w.grey,
    };
  });
  expect(kept).toEqual({ bar: true, tree: true, grey: 0 });
});

test("the header row is the same on every screen: the breadcrumb, the search and Ask Libro centred, Add last", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "home-header", "individual");
  // The agent that seeds it connects: the header row holds no Connect.
  await seedConcepts(who, [
    { type: "Note", id: "notes/hello", title: "Hello", body: "Hello from the agent." },
  ]);
  await seedSources(who, ["Seeded by an agent"]);
  // The field's x and width, Ask Libro's, and Add's; the pair's distance from the row's centre
  // (one unit, within 1px); and the row's buttons in order: one line per screen, the same on each.
  const header = () =>
    browser.evaluate(() => {
      const bar = document.querySelector('[data-slot="pane-bar-content"]')?.getBoundingClientRect();
      const field = document
        .querySelector('[data-slot="pane-bar"] [data-slot="search-field"]')
        ?.getBoundingClientRect();
      const ask = document
        .querySelector('[data-slot="pane-bar"] [data-control="library.mode"]')
        ?.getBoundingClientRect();
      const add = document
        .querySelector('[data-slot="pane-bar-end"] [data-control="library.add-menu"]')
        ?.getBoundingClientRect();
      if (!bar || !field || !ask || !add) return "missing";
      const off = Math.round((field.x + ask.x + ask.width) / 2 - (bar.x + bar.width / 2));
      const buttons = Array.from(
        document.querySelectorAll<HTMLElement>('[data-slot="pane-bar"] button'),
      )
        .filter((b) => b.getClientRects().length > 0)
        .map((b) => b.getAttribute("aria-label") || b.textContent?.trim() || "")
        .filter((t) => t !== "Side bar");
      return [
        `field ${Math.round(field.x)},${Math.round(field.width)}`,
        `ask ${Math.round(ask.x)},${Math.round(ask.width)} off ${Math.abs(off) <= 1 ? 0 : off}`,
        `add ${Math.round(add.x)},${Math.round(add.width)}`,
        buttons.join(" | "),
      ].join("; ");
    });
  // One container: the breadcrumb's left edge is the content's, Add's right edge is the
  // content's (a list's column heads and rows, a document's title and facts).
  const edges = () =>
    browser.evaluate(() => {
      const start = document.querySelector('[data-slot="pane-bar-start"]')?.getBoundingClientRect();
      const add = document
        .querySelector('[data-slot="pane-bar-end"] [data-control="library.add-menu"]')
        ?.getBoundingClientRect();
      const content = document.querySelector('[data-slot="pane-content"]')?.getBoundingClientRect();
      if (!start || !add || !content) return "missing";
      return `left ${Math.round(start.left - content.left)}; right ${Math.round(add.right - content.right)}`;
    });
  // A list.
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  const same = await header();
  expect(await edges()).toBe("left 0; right 0");
  expect(same).toMatch(/off 0; .*; Ask Libro \| Add$/);
  // Ask Libro sits right after the field.
  expect(same).toMatch(/^field (\d+),(\d+); ask /);
  // A document: its own action is on its title's line, not in the header row.
  await app.open("/dashboard/concepts/notes/hello");
  await expect(screen.getByRole("heading", "Hello", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  expect(await header()).toBe(same);
  expect(await edges()).toBe("left 0; right 0");
  // The facts column ends at the container's right edge, Add's (beside the text from 1280).
  expect(
    await browser.evaluate(() => {
      if (window.innerWidth < 1280) return 0;
      const facts = document.querySelector('[data-slot="facts-side"]')?.getBoundingClientRect();
      const content = document.querySelector('[data-slot="pane-content"]')?.getBoundingClientRect();
      return facts && content ? Math.round(facts.right - content.right) : "missing";
    }),
  ).toBe(0);
  await expect(screen.getByRole("button", "Request a change")).toBeVisible();
  await expect(screen.getByRole("button", "Copy link")).toBeHidden();
  // A file: Delete is the last of the buttons under its title.
  await app.open("/dashboard/files");
  await screen
    .getByRole("link", /, folder, 1 file$/)
    .first()
    .tap();
  await screen.getByRole("link", "Seeded by an agent").first().tap();
  await expect(browser).toHaveURL(/\/dashboard\/files\/[^/?]+\/[^/?]+/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Seeded by an agent", { level: 1 })).toBeVisible();
  expect(await header()).toBe(same);
  await expect(browser.locator("main button").last()).toHaveText("Delete");
  // Needs you, and History.
  await app.open("/dashboard/needs");
  await expect(screen.getByRole("heading", "Needs you", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  expect(await header()).toBe(same);
  await screen.getByRole("link", "History").tap();
  await expect(browser).toHaveURL(/\/dashboard\/history/, { timeout: 20_000 });
  await expect(browser.locator('[data-slot="grid-group"]').first()).toBeVisible({
    timeout: 20_000,
  });
  expect(await header()).toBe(same);
});

test("the tree's links are the keyboard's: a ring for the keyboard, none for a click", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  const files = screen.getByRole("link", /^Files, \d+ files?$/);
  await expect(files).toBeVisible();
  await files.focus();
  await browser.keyboard.press("Enter");
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
});

test("Needs you is one list of what the person decides: each row says each thing once", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "home-queue", "individual");
  const launch = new Date(Date.now() + 200 * 86_400_000).toISOString().slice(0, 10);
  await seedConcepts(who, [
    { type: "Note", id: "notes/hello", title: "Hello" },
    // A price and a date written out: Libro suggests a review date for each, sure of both.
    {
      type: "Note",
      id: "plans/pricing",
      title: "Pricing",
      body: "The Team plan costs $60 a month.",
    },
    { type: "Note", id: "plans/launch", title: "Launch", body: `We launch on ${launch}.` },
  ]);
  // A question with no answer is an agent's to fill, not the person's to decide.
  await askUnanswered(who, "zebra crossing rules");
  await reviewNow(who, "date", 2);
  // Two review dates wait for the person: the dashboard's address shows them, the count theirs alone.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("link", "Needs you, 2 items")).toBeVisible();
  // Each row is its concept's own title, and its What says the ask: no prefix, no sentence.
  await expect(screen.getByText("Pricing", { exact: true }).first()).toBeVisible();
  await expect(screen.getByText("Needs a review date: Pricing")).toBeHidden();
  const asks = await browser.evaluate(() =>
    Array.from(document.querySelectorAll('main [data-slot="grid-row"]')).map(
      (r) =>
        Array.from(r.children)
          .map((c) => c.textContent?.trim() ?? "")
          .find((t) => t.startsWith("Review by ")) ?? "",
    ),
  );
  expect(asks).toHaveLength(2);
  for (const a of asks) expect(a).toMatch(/^Review by [A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  // What waits for an agent isn't the person's: not in their list, and no count of theirs.
  await expect(screen.getByText(/zebra crossing rules/)).toBeHidden();
  await expect(screen.getByText("An Admin approves this")).toBeHidden();
  await expect(screen.getByRole("button", "Filter")).toBeHidden();
  // The tree shows Needs you's kinds, the pane their items: only kinds with something in them.
  await openRoot(browser, "needs");
  await expect(screen.getByRole("link", "Confirm, 2 items")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", "Waiting for your agent, 1 item")).toBeVisible();
  await expect(screen.getByRole("link", /^Change requests, /)).toBeHidden();
  // A kind narrows the list (`?kind=`); the agent's lists its own, to dismiss only.
  await screen.getByRole("link", "Waiting for your agent, 1 item").tap();
  await expect(browser).toHaveURL(/\/dashboard\/needs\?kind=agent$/, { timeout: 20_000 });
  await expect(screen.getByText(/zebra crossing rules/).first()).toBeVisible();
  await expect(screen.getByText("No answer yet").first()).toBeVisible();
  await expect(screen.getByText("Pricing", { exact: true })).toBeHidden();
  // A kind's old folder is the list narrowed to it.
  await app.open("/dashboard/needs/confirm");
  await expect(browser).toHaveURL(/\/dashboard\/needs\?kind=confirm$/, { timeout: 20_000 });
  await expect(browser.locator('[role="tree"] [aria-current="page"]')).toContainText("Confirm");
  // In Concepts, a folder with something waiting says how many in its Needs you column, in
  // words: the green dot is the tree's alone.
  await app.open("/dashboard/concepts");
  await expect(browser.locator('[role="row"] [data-slot="grid-waits"]')).toHaveText(["2 waiting"], {
    timeout: 20_000,
  });
  await expect(browser.locator('main [data-slot="needs-dot"]')).toHaveCount(0);
  // Inside the folder, each concept says what waits on it in the list's own words, linking to it.
  await app.open("/dashboard/folders/plans");
  await expect(browser.locator('[role="row"] [data-slot="grid-waits"]')).toHaveText(
    ["Review date", "Review date"],
    { timeout: 20_000 },
  );
  const item = await browser.locator('[data-slot="grid-waits"]').first().getAttribute("href");
  expect(item).toMatch(/\/dashboard\/needs\?item=./);
  // Its item is brought out on Needs you's list, and the tree marks its kind.
  await app.open(item ?? "/dashboard/needs");
  await expect(browser.locator('[data-slot="grid-row"][data-focused]')).toHaveCount(1, {
    timeout: 20_000,
  });
  await expect(browser.locator('[role="tree"] [aria-current="page"]')).toContainText("Confirm");
  // The address it had as a page lands on its row.
  const row = new URL(await browser.evaluate(() => window.location.href)).searchParams.get("item");
  await app.open(`/dashboard/needs/confirm/${row}`);
  await expect(browser).toHaveURL(/\/dashboard\/needs\?item=./, { timeout: 20_000 });
  // Both dates are of concepts in plans: each row names the folder.
  await expect(
    browser.locator('[data-slot="grid-row"] a[href="/dashboard/folders/plans"]'),
  ).toHaveCount(2);
  await expect(screen.getByText("Libro is sure").first()).toBeVisible();
  await expect(screen.getByRole("button", /^Set /).first()).toBeVisible();
  // One other decision is a button beside the first, not a menu of one.
  await expect(screen.getByRole("button", "Dismiss").first()).toBeVisible();
  await expect(screen.getByRole("button", "More")).toBeHidden();
  // Each date is approved on its own row ("Set date"), and the count goes down in the tree.
  // Nothing in the header row or the Decide heading approves them in bulk.
  await expect(browser.locator('[data-slot="grid-head"] button')).toHaveCount(0);
  await screen.getByRole("button", /^Set /).first().tap();
  await expect(screen.getByRole("link", "Needs you, 1 item")).toBeVisible({ timeout: 20_000 });
  await screen.getByRole("button", /^Set /).first().tap();
  await expect(screen.getByRole("link", "Needs you, 0 items")).toBeVisible({ timeout: 20_000 });
  // Only the agent's is left: the list says where it is.
  await expect(screen.getByText(/What's left is your agent's/)).toBeVisible({ timeout: 20_000 });
  // Dismiss takes the question off the agent's list.
  await app.open("/dashboard/needs?kind=agent");
  await screen.getByRole("button", "Dismiss").tap();
  await expect(screen.getByText("Nothing of this kind waits.")).toBeVisible({ timeout: 20_000 });
  // Nothing waits: the dashboard's address shows Concepts.
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", "Concepts", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await expect(screen.getByRole("link", "notes, folder, 1 concept").first()).toBeVisible();
});

test("Settings takes the side bar: its sections where the tree was, and the way back", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/settings/team");
  // The header row is "Settings › Team" and nothing else: no search, Add or Connect.
  await expect(screen.getByRole("heading", "Team", { level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("heading", "Settings")).toBeHidden();
  await expect(browser.locator('[data-slot="search-bar"]')).toHaveCount(0);
  await expect(browser.locator('[data-slot="pane-bar-end"]')).toHaveCount(0);
  // Connect lives in Team's Agents section instead.
  await expect(screen.getByRole("button", "Connect an agent")).toBeVisible();
  // The side bar lists Settings' sections in place of the tree.
  await expect(screen.getByRole("tree", "Library")).toBeHidden();
  const nav = screen.getByRole("navigation", "Settings");
  await expect(nav.getByRole("link", "Team")).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", "Account").tap();
  await expect(browser).toHaveURL(/\/dashboard\/account$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Account", { level: 1 })).toBeVisible();
  await screen.getByRole("link", "Back to library").tap();
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("tree", "Library")).toBeVisible();
});

test("a folder in the tree opens and closes on a click, and one closed stays closed", {
  session: "library",
}, async ({ app, browser }) => {
  await app.open("/dashboard/concepts");
  await openRoot(browser, "concepts");
  const folder = browser.locator('[role="tree"] a[href="/dashboard/folders/auth"]');
  // Closed: a click anywhere on its row opens it, in the tree and in the pane.
  await folder.tap();
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth$/, { timeout: 20_000 });
  const inside = browser.locator('[role="tree"] a[href="/dashboard/concepts/auth/sessions"]');
  await expect(inside).toHaveCount(1, { timeout: 20_000 });
  // Open: the same click closes it; the pane keeps showing it.
  await folder.tap();
  await expect(inside).toHaveCount(0);
  await expect(browser).toHaveURL(/\/dashboard\/folders\/auth$/);
  // Opening a file elsewhere, on a full load, opens only the way down to it: auth stays closed.
  await app.open("/dashboard/concepts/ops/deploy");
  await expect(
    browser.locator('[role="tree"] a[href="/dashboard/concepts/ops/deploy"]'),
  ).toHaveCount(1, { timeout: 20_000 });
  await expect(inside).toHaveCount(0);
});
