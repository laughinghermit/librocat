/**
 * The main screen, the Library: a new library's one step (Connect an agent,
 * in a panel over it), its four tabs (Needs you, Concepts, Files, History) and
 * which one `/dashboard` opens on, moving around without a reload or a
 * grey flash, and Needs you: its kinds in the Filter, the ones in use
 * counted on its button, and a decision that keeps the screen.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { askUnanswered, seedConcepts, signIn } from "./support.ts";

test("a new library is one step: Connect an agent, in a panel that Escape closes", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "home-fresh", "free");
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  // Nothing waits, and no timeline yet: no tabs, the empty state's one sentence and one button.
  await expect(screen.getByText("Connect your first agent")).toBeVisible();
  await expect(screen.getByRole("navigation", "Library")).toBeHidden();
  await expect(screen.getByLabel("Search concepts")).toBeHidden();
  // The panel opens over the screen, with the agents' tabs, and closes on Escape.
  await screen.getByRole("button", "Connect an agent").tap();
  await expect(screen.getByRole("dialog", "Connect an agent")).toBeVisible();
  await expect(
    screen.getByText(/^claude mcp add --transport http --scope user librocat \S+\/mcp$/),
  ).toBeVisible();
  await screen.getByRole("tab", "Any agent").tap();
  await expect(screen.getByText(/^\S+\/mcp$/).first()).toBeVisible();
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("dialog")).toBeHidden();
  // Focus goes back to the button that opened it.
  const focused = await browser.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
  expect(focused).toBe("Connect an agent");
});

test("moving around is one page: no grey placeholders, the bar never redrawn or moved", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  // Watch the page from here on: the bar's node, and any placeholder that shows.
  await browser.evaluate(() => {
    const w = window as unknown as { bar: Element | null; grey: number };
    w.bar = document.querySelector("header");
    w.grey = 0;
    const seen = () => {
      if (document.querySelector('main [data-slot="skeleton"], main [aria-busy="true"]')) {
        w.grey += 1;
      }
    };
    new MutationObserver(seen).observe(document.body, { childList: true, subtree: true });
    return null;
  });
  // The bar's left edge: the same on a long page and a short one (the scrollbar's room is kept).
  const edge = () =>
    browser.evaluate(() => document.querySelector("header > div")?.getBoundingClientRect().x ?? -1);
  const edges = [await edge()];
  // The Library's title, its buttons, and its tab row: where each sits.
  const header = () =>
    browser.evaluate(() =>
      [
        "main h1",
        'main button[aria-haspopup="menu"]',
        'nav[aria-label="Library"]',
        'nav[aria-label="Library"] a:last-child',
      ]
        .map((s) => {
          const r = document.querySelector(s)?.getBoundingClientRect();
          return r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}` : "none";
        })
        .join(" "),
    );
  const still = await header();
  // Every request answers 400ms later, as on a slow network.
  await browser.route(/localhost/, async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  // The three tabs switch in place: the title, the buttons and the tabs stay put.
  await screen.getByRole("link", /^Files \d/).tap();
  await expect(screen.getByLabel("Search files")).toBeVisible();
  await expect(browser).toHaveURL(/\/dashboard\?tab=files/);
  expect(await header()).toBe(still);
  // History reads its rows when first opened: the screen stays till they're here, nothing moves.
  await screen.getByRole("link", /^History$/).tap();
  await expect(screen.getByLabel("Search history")).toBeVisible({ timeout: 20_000 });
  await expect(browser).toHaveURL(/\/dashboard\?tab=history/);
  expect(await header()).toBe(still);
  await screen.getByRole("link", /^Needs you \d/).tap();
  await expect(screen.getByRole("link", /^Needs you \d/)).toHaveAttribute("aria-current", "page");
  await expect(browser).toHaveURL(/\/dashboard\/review/);
  await expect(screen.getByLabel("Search concepts")).toBeHidden();
  expect(await header()).toBe(still);
  await screen.getByRole("link", /^Concepts \d/).tap();
  await expect(screen.getByLabel("Search concepts")).toBeVisible();
  await expect(browser).toHaveURL(/\/dashboard\/concepts/);
  expect(await header()).toBe(still);
  // Back returns to the tab before.
  await browser.back();
  await expect(browser).toHaveURL(/\/dashboard\/review/);
  await screen.getByRole("link", /^Concepts \d/).tap();
  await expect(screen.getByLabel("Search concepts")).toBeVisible();

  await screen.getByRole("link", "Settings").tap();
  await expect(screen.getByRole("heading", "Settings", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  edges.push(await edge());
  await screen.getByRole("link", "Team").tap();
  await expect(screen.getByRole("heading", "Members")).toBeVisible({ timeout: 20_000 });
  edges.push(await edge());
  await screen.getByRole("link", "Billing").tap();
  await expect(screen.getByRole("heading", "Usage")).toBeVisible({ timeout: 20_000 });
  edges.push(await edge());
  await screen.getByRole("link", "Library").first().tap();
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  edges.push(await edge());
  // A concept opens in place once its text is here, still slow: no placeholder meanwhile.
  await screen.getByRole("link", /^Concepts \d/).tap();
  await screen.getByRole("link", /^auth\s*2 concepts/).tap();
  await expect(screen.getByRole("button", /^Sessions/)).toBeVisible({ timeout: 20_000 });
  await screen.getByRole("button", /^Sessions/).tap();
  await expect(screen.getByText("Sessions last 30 days.", { exact: false })).toBeVisible({
    timeout: 20_000,
  });
  await browser.unrouteAll();
  const kept = await browser.evaluate(() => {
    const w = window as unknown as { bar: Element | null; grey: number };
    return { same: w.bar === document.querySelector("header"), grey: w.grey };
  });
  expect(kept).toEqual({ same: true, grey: 0 });
  expect(new Set(edges).size).toBe(1);
});

test("the tabs are links the keyboard reaches: a ring for the keyboard, none for a click", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  await screen.getByRole("link", /^Files \d/).tap();
  await expect(screen.getByLabel("Search files")).toBeVisible();
  const ring = () =>
    browser.evaluate(() => document.activeElement?.matches(":focus-visible") ?? false);
  expect(await ring()).toBe(false);
  // Shift+Tab reaches Concepts, with its ring; Enter opens it.
  await browser.keyboard.press("Shift+Tab");
  expect(await ring()).toBe(true);
  await browser.keyboard.press("Enter");
  await expect(screen.getByLabel("Search concepts")).toBeVisible();
  await expect(screen.getByRole("link", /^Concepts \d/)).toHaveAttribute("aria-current", "page");
});

test("/dashboard opens on Needs you while something waits; Dismiss takes the row away, and then it opens on Concepts", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "home-queue", "individual");
  await seedConcepts(who, [{ type: "Note", id: "notes/hello", title: "Hello" }]);
  await askUnanswered(who, "zebra crossing rules");
  // A question with no answer waits for the person: the Library opens on it.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/review/, { timeout: 20_000 });
  await expect(screen.getByRole("link", /^Needs you 1/)).toHaveAttribute("aria-current", "page");
  await expect(screen.getByRole("link", "Library")).toHaveAttribute("aria-current", "page");
  // No filter in use: no chip. A short list keeps its day heading, each
  // row's time on the right: when it was last asked.
  await expect(screen.getByRole("button", /, remove$/)).toBeHidden();
  await expect(screen.getByRole("heading", "Today")).toBeVisible();
  await expect(screen.getByText(/^\d{1,2}:\d{2} [ap]m$/).first()).toBeVisible();
  // One kind waits, so the Filter has no Kind to choose from; its Date is the same on every tab.
  await screen.getByRole("button", "Filter").tap();
  await expect(screen.getByRole("menuitem", "Kind")).toBeHidden();
  await screen.getByRole("menuitem", "Date").tap();
  await screen.getByRole("menuitemcheckbox", "Today").tap();
  await expect(browser).toHaveURL(/when=today/);
  await browser.keyboard.press("Escape");
  await browser.keyboard.press("Escape");
  await expect(screen.getByText("zebra crossing rules")).toBeVisible();
  // A filtered list has no headings: the row says its day.
  await expect(screen.getByRole("heading", "Today")).toBeHidden();
  // The choice in force is a chip; pressing it takes it off.
  await screen.getByRole("button", "Today, remove").tap();
  await expect(browser).not.toHaveURL(/when=/);
  // A link that names a kind still filters, its chip beside the Filter; Clear, at the menu's foot, takes it off.
  await app.open("/dashboard/review?kind=missing");
  await expect(screen.getByRole("button", "Missing, remove")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByText("zebra crossing rules")).toBeVisible();
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Clear").tap();
  await expect(browser).not.toHaveURL(/kind=/);
  await expect(screen.getByRole("button", "Missing, remove")).toBeHidden();
  await screen.getByRole("button", "Dismiss").tap();
  // The tab stays, clear, its count down without a reload.
  await expect(screen.getByText("Nothing needs you.")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", /^Needs you 0/)).toBeVisible();
  // Nothing waits: the Library opens on Concepts.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/concepts/, { timeout: 20_000 });
  await expect(screen.getByRole("button", /^Hello/)).toBeVisible();
});

test("the logo is the home button: from Settings, one tap back to the Library", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/settings");
  await expect(screen.getByRole("heading", "Settings", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await screen.getByRole("link", "librocat, home").tap();
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await expect(browser).toHaveURL(/\/dashboard(\/(concepts|review))?(\?|$)/);
});
