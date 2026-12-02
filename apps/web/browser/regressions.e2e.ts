/**
 * The bug bash's findings (2026-10-04), each failed before its fix, and the
 * phone-width smoke: the public pages and the explorer fit a phone.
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

test("an unknown concept and an unknown page say so, each with a way back", {
  session: "free",
}, async ({ app, screen }) => {
  await app.open("/dashboard/concepts/does-not-exist");
  await expect(screen.getByRole("link", "Back to the Library")).toBeVisible();
  await app.open("/no-such-page");
  await expect(screen.getByRole("link", "Go to the home page")).toBeVisible();
});

test("on a phone, the explorer fits the screen: the pane alone, the tree in a drawer, Connect and Team in reach", {
  session: "library",
}, async ({ app, browser, screen }) => {
  await browser.setViewport({ width: 390, height: 844 });
  for (const path of [
    "/dashboard/concepts",
    "/dashboard/concepts/auth/token-refresh",
    "/dashboard/needs",
    "/dashboard/history",
  ]) {
    await app.open(path);
    // A phone's header row has a search button in place of the field.
    await expect(screen.getByRole("button", "Search").first()).toBeVisible({ timeout: 20_000 });
    expect(await browser.evaluate(noSideScroll), path).toBe(true);
  }
  // The tree isn't beside the pane on a phone: its button opens it over the screen.
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("link", /^Files, \d+ files?$/)).toBeHidden();
  await screen.getByRole("button", "Side bar").tap();
  await screen.getByRole("link", /^Files, \d+ files?$/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/files$/, { timeout: 20_000 });
  // Choosing a place closes it.
  await expect(screen.getByRole("link", /^Needs you, \d+ items?$/)).toBeHidden();
  // The search button opens the field across the header row; Enter searches.
  await screen.getByRole("button", "Search").tap();
  const field = browser.locator('[data-slot="pane-bar"] input[aria-label="Search"]');
  await expect(field).toBeFocused();
  expect(await browser.evaluate(noSideScroll)).toBe(true);
  await field.fill("deploy");
  await browser.keyboard.press("Enter");
  await expect(browser).toHaveURL(/\/dashboard\/search\?q=deploy$/, { timeout: 20_000 });
  // Connect is in the library's menu, its panel within the screen.
  await screen.getByRole("button", "Side bar").tap();
  await screen.getByRole("button", /^Library: /).tap();
  await screen.getByRole("menuitem", "Connect an agent").tap();
  await expect(screen.getByRole("dialog", "Connect an agent")).toBeVisible({ timeout: 20_000 });
  expect(await browser.evaluate(noSideScroll)).toBe(true);
  // Team keeps a member's role on screen.
  await app.open("/dashboard/settings/team");
  await expect(screen.getByRole("main").getByText("Owner", { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  expect(await browser.evaluate(noSideScroll)).toBe(true);
});

test("the dashboard's address opens the Library, Settings is in the account menu, and old addresses still land", {
  session: "library",
}, async ({ app, browser, screen }) => {
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(screen.getByRole("tree", "Library")).toBeVisible();
  await screen.getByRole("button", /^Account, /).tap();
  await expect(screen.getByRole("menuitem", "Settings")).toBeVisible();
  await expect(screen.getByRole("menuitem", "Sign out")).toBeVisible();
  await browser.keyboard.press("Escape");
  // Every address an older release linked to, in one place.
  for (const [from, to] of [
    ["/dashboard/team", /\/dashboard\/settings\/team$/],
    ["/dashboard/review", /\/dashboard\/needs$/],
    ["/dashboard/libro", /\/dashboard\/needs$/],
    ["/dashboard/needs/confirm", /\/dashboard\/needs\?kind=confirm$/],
    ["/dashboard?tab=files", /\/dashboard\/files$/],
    ["/dashboard?tab=concepts", /\/dashboard\/concepts$/],
    ["/dashboard?tab=history", /\/dashboard\/history/],
    ["/dashboard/concepts?shelf=ops", /\/dashboard\/folders\/ops$/],
    ["/dashboard/concepts?q=deploy", /\/dashboard\/search\?q=deploy$/],
    ["/dashboard/concepts?view=map", /\/dashboard\/concepts$/],
    ["/dashboard/folders/ops?view=read", /\/dashboard\/folders\/ops$/],
    ["/dashboard/folders/ops?open=ops%2Fdeploy", /\/dashboard\/concepts\/ops\/deploy$/],
    ["/dashboard/sources", /\/dashboard\/files$/],
    ["/dashboard/connect?tab=agents", /\/dashboard\/settings\/team/],
  ] as const) {
    await app.open(from);
    await expect(browser).toHaveURL(to, { timeout: 15_000 });
  }
});
