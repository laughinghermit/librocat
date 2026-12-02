/**
 * The bug bash's findings (2026-10-04), kept as regression tests: each
 * failed on the code before its fix.
 */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { site } from "./support.ts";

const noSideScroll = () => document.documentElement.scrollWidth <= window.innerWidth;

test("the public pages fit a phone, with the header's links in a menu", async ({
  app,
  browser,
  screen,
}) => {
  await browser.setViewport({ width: 360, height: 780 });
  for (const path of ["/", "/privacy"]) {
    await app.open(path);
    expect(await browser.evaluate(noSideScroll)).toBe(true);
  }
  await screen.getByRole("button", "Menu").tap();
  await screen.getByRole("menuitem", "Pricing").tap();
  await expect(screen.getByRole("heading", "Pricing")).toBeVisible();
});

test("sign-up refuses an address longer than 254 characters", async ({ app, screen }) => {
  await app.open("/sign-up");
  await expect(screen.getByLabel("Email")).toHaveAttribute("maxlength", "254");
  const res = await fetch(`${site}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: site },
    body: JSON.stringify({
      email: `${"a".repeat(290)}@example.com`,
      password: "fixture-long-pw",
      name: "x",
    }),
  });
  expect(res.status).toBe(400);
});

test("a copy button copies, or says it could not", async ({ app, screen }) => {
  await app.open("/");
  await screen.getByRole("button", "Copy").first().tap();
  // The toast, and the live region that reads it out: either says it.
  await expect(screen.getByText(/Copied to clipboard|Could not copy/).first()).toBeVisible();
});

test("Billing says why seats could not change", { session: "team" }, async ({ app, screen }) => {
  await app.open("/dashboard/billing");
  await screen.getByLabel("Seats").fill("4");
  await screen.getByRole("button", "Update seats").tap();
  await expect(screen.getByText(/The seats could not be changed\. Please try again/)).toBeVisible({
    timeout: 15_000,
  });
});

test("an unknown concept says so inside the dashboard, with a way back", {
  session: "free",
}, async ({ app, screen }) => {
  await app.open("/dashboard/concepts/does-not-exist");
  await expect(screen.getByRole("link", "Back to the Library")).toBeVisible();
});

test("an unknown page says so, with a way home", async ({ app, screen }) => {
  await app.open("/no-such-page");
  await expect(screen.getByRole("link", "Go to the home page")).toBeVisible();
});

test("on a phone, the explorer fits the screen: the pane alone, the tree in a drawer", {
  session: "library",
}, async ({ app, browser, screen }) => {
  for (const width of [360, 390]) {
    await browser.setViewport({ width, height: 844 });
    for (const path of [
      "/dashboard/concepts",
      "/dashboard/folders/auth",
      "/dashboard/concepts/auth/token-refresh",
      "/dashboard/needs",
      "/dashboard/files",
      "/dashboard/history",
      "/dashboard/search?q=deploy",
    ]) {
      await app.open(path);
      // A phone's header row: the side bar's button, the place's name, a search button, Add.
      await expect(screen.getByRole("button", "Search").first()).toBeVisible();
      expect(await browser.evaluate(noSideScroll), `${path} at ${width}`).toBe(true);
    }
  }
  // The tree isn't beside the pane on a phone: its button opens it over the screen.
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("link", /^Files, \d+ files?$/)).toBeHidden();
  await screen.getByRole("button", "Side bar").tap();
  await screen.getByRole("link", /^Files, \d+ files?$/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
  // Choosing a place closes it.
  await expect(screen.getByRole("link", /^Needs you, \d+ items?$/)).toBeHidden();
  expect(await browser.evaluate(noSideScroll)).toBe(true);
  // The search button opens the field across the header row, Ask Libro beside it; Close puts it away.
  await screen.getByRole("button", "Search").tap();
  const field = browser.locator('[data-slot="pane-bar"] input[aria-label="Search"]');
  await expect(field).toBeFocused();
  await expect(screen.getByRole("button", "Ask Libro")).toBeVisible();
  expect(await browser.evaluate(noSideScroll)).toBe(true);
  await screen.getByRole("button", "Close search").tap();
  await expect(field).toBeHidden();
  await screen.getByRole("button", "Search").tap();
  await field.fill("deploy");
  await browser.keyboard.press("Enter");
  await expect(browser).toHaveURL(/\/dashboard\/search\?q=deploy$/, { timeout: 20_000 });
});

test("on a phone, Connect's tabs and copy blocks fit", { session: "library" }, async ({
  app,
  browser,
  screen,
}) => {
  await browser.setViewport({ width: 390, height: 844 });
  await app.open("/dashboard/connect");
  await expect(screen.getByRole("heading", "Connect an agent")).toBeVisible();
  const overflowing = await browser.evaluate(() => [
    ...Array.from(document.querySelectorAll('[data-slot="tabs-list"]'))
      .filter((e) => e.scrollHeight > e.clientHeight + 1)
      .map(() => "tabs"),
    ...Array.from(document.querySelectorAll("pre"))
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map(() => "pre"),
  ]);
  expect(overflowing).toEqual([]);
});

test("on a phone, Connect is in the library's menu and its panel fits the screen", {
  session: "library",
}, async ({ app, browser, screen }) => {
  await browser.setViewport({ width: 390, height: 844 });
  await app.open("/dashboard");
  await screen.getByRole("button", "Side bar").tap();
  await screen.getByRole("button", /^Library: /).tap();
  await screen.getByRole("menuitem", "Connect an agent").tap();
  await expect(screen.getByRole("dialog", "Connect an agent")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("tab", "Any other agent")).toBeVisible();
  expect(await browser.evaluate(noSideScroll)).toBe(true);
});

test("a concept's address shows it, and a link to another concept shows that one", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts/auth/token-refresh");
  const link = screen.getByRole("link", "sessions");
  await expect(link).toHaveAttribute("href", "/dashboard/concepts/auth/sessions");
  await link.tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/auth\/sessions$/);
  await expect(screen.getByText(/Signing out ends every session/)).toBeVisible();
});

test("on a phone, Team keeps a member's role on screen", { session: "library" }, async ({
  app,
  browser,
  screen,
}) => {
  await browser.setViewport({ width: 390, height: 844 });
  await app.open("/dashboard/settings/team");
  // A phone's row is the name and the role: the quiet badges beside a name (You) need the width.
  await expect(screen.getByRole("main").getByText("Owner", { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  const clipped = await browser.evaluate(() =>
    Array.from(document.querySelectorAll('main [data-slot="badge"]'))
      .filter((b) => {
        const box = b.getBoundingClientRect();
        return box.width > 0 && box.right > window.innerWidth + 1;
      })
      .map((b) => b.textContent),
  );
  expect(clipped).toEqual([]);
});

test("the dashboard's address opens the Library, with Settings in the account menu", {
  session: "library",
}, async ({ app, browser, screen }) => {
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("tree", "Library")).toBeVisible();
  // The account, at the side bar's foot: Settings' sections, then Sign out.
  await screen.getByRole("button", /^Account, /).tap();
  await expect(screen.getByRole("menuitem", "Settings")).toBeVisible();
  await expect(screen.getByRole("menuitem", "Sign out")).toBeVisible();
  await browser.keyboard.press("Escape");
  const concept = await browser.evaluate(() =>
    fetch("/dashboard/concepts/ops/deploy").then((r) => r.text()),
  );
  expect(concept).toContain("Deploying the site");
  // Settings has four tabs, Team among them.
  await app.open("/dashboard/settings");
  const tabs = await browser.evaluate(() =>
    Array.from(document.querySelectorAll('nav[aria-label="Settings"] a')).map((a) =>
      a.textContent?.trim(),
    ),
  );
  expect(tabs).toEqual(["Library", "Team", "Billing", "Account"]);
  // The old addresses still land somewhere.
  for (const [from, to] of [
    ["/dashboard/team", /\/dashboard\/settings\/team$/],
    ["/dashboard/connect", /\/dashboard\/connect$/],
    ["/dashboard/review", /\/dashboard\/needs$/],
    ["/dashboard?tab=files", /\/dashboard\/files$/],
    ["/dashboard?tab=concepts", /\/dashboard\/concepts$/],
    ["/dashboard?tab=review", /\/dashboard\/needs$/],
    ["/dashboard?tab=history", /\/dashboard\/history/],
    ["/dashboard/concepts", /\/dashboard\/concepts$/],
    ["/dashboard/concepts?shelf=ops", /\/dashboard\/folders\/ops$/],
    ["/dashboard/folders/ops?open=ops%2Fdeploy", /\/dashboard\/concepts\/ops\/deploy$/],
    ["/dashboard/sources", /\/dashboard\/files$/],
    ["/dashboard/billing", /\/dashboard\/billing$/],
    ["/dashboard/account", /\/dashboard\/account$/],
  ] as const) {
    await app.open(from);
    await expect(browser).toHaveURL(to, { timeout: 15_000 });
  }
});
