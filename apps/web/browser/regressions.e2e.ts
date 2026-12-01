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
  await expect(screen.getByText(/Copied to clipboard|Could not copy/)).toBeVisible();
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

test("on a phone, the Library and its four tabs fit the screen, the tabs in one row", {
  session: "library",
}, async ({ app, browser, screen }) => {
  for (const width of [360, 390, 430]) {
    await browser.setViewport({ width, height: 844 });
    await app.open("/dashboard/concepts");
    await expect(screen.getByRole("heading", "Library")).toBeVisible();
    expect(await browser.evaluate(noSideScroll)).toBe(true);
    const rows = await browser.evaluate(
      () =>
        new Set(
          Array.from(document.querySelectorAll('nav[aria-label="Library"] a')).map((a) =>
            Math.round(a.getBoundingClientRect().y),
          ),
        ).size,
    );
    expect(rows).toBe(1);
    // All four on the screen, History's right edge inside it.
    const right = await browser.evaluate(
      () =>
        document.querySelector('nav[aria-label="Library"] a:last-child')?.getBoundingClientRect()
          .right ?? 0,
    );
    expect(right).toBeLessThanOrEqual(width);
    for (const tab of [/^Files \d/, /^Needs you \d/, /^History$/, /^Concepts \d/]) {
      await screen.getByRole("link", tab).tap();
      expect(await browser.evaluate(noSideScroll)).toBe(true);
    }
  }
});

test("on a phone, the Library and a search fit the screen", {
  session: "library",
}, async ({ app, browser, screen }) => {
  await browser.setViewport({ width: 390, height: 844 });
  await app.open("/dashboard/concepts?q=deploy");
  await expect(screen.getByRole("heading", "Library")).toBeVisible();
  expect(await browser.evaluate(noSideScroll)).toBe(true);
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

test("on a phone, the Library and its connect panel fit the screen", {
  session: "library",
}, async ({ app, browser, screen }) => {
  await browser.setViewport({ width: 390, height: 844 });
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  expect(await browser.evaluate(noSideScroll)).toBe(true);
  await screen.getByRole("button", "Connect an agent").tap();
  await expect(screen.getByRole("dialog", "Connect an agent")).toBeVisible();
  const wide = await browser.evaluate(() => {
    const d = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    return d ? d.right > window.innerWidth || d.left < 0 : true;
  });
  expect(wide).toBe(false);
});

test("a concept opens in the list, and a link to another concept opens that one", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts/auth/token-refresh");
  const link = screen.getByRole("link", "sessions");
  await expect(link).toHaveAttribute("href", "/dashboard/concepts/auth/sessions?tab=concepts");
  await link.tap();
  // It opens in the list, as its row does.
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/auth\/sessions/);
  await expect(screen.getByText(/Signing out ends every session/)).toBeVisible();
});

test("on a phone, Team keeps a member's badges on screen", { session: "library" }, async ({
  app,
  browser,
  screen,
}) => {
  await browser.setViewport({ width: 390, height: 844 });
  await app.open("/dashboard/settings/team");
  await expect(screen.getByText("You")).toBeVisible();
  const clipped = await browser.evaluate(() =>
    Array.from(document.querySelectorAll('[data-slot="item"] [data-slot="badge"]'))
      .filter((b) => {
        const item = b.closest('[data-slot="item"]')?.getBoundingClientRect();
        return item && b.getBoundingClientRect().right > item.right + 1;
      })
      .map((b) => b.textContent),
  );
  expect(clipped).toEqual([]);
});

test("the dashboard's address opens the Library, with the two places in the bar", {
  session: "library",
}, async ({ app, browser, screen }) => {
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  const places = await browser.evaluate(() =>
    Array.from(
      document.querySelectorAll('nav[aria-label="Dashboard"] [data-slot="nav-label"]'),
    ).map((a) => a.textContent?.trim()),
  );
  expect(places).toEqual(["Library", "Settings"]);
  await expect(screen.getByRole("link", "Library")).toHaveAttribute("aria-current", "page");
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
    ["/dashboard/review", /\/dashboard\/review$/],
    ["/dashboard?tab=files", /\/dashboard\?tab=files$/],
    ["/dashboard?tab=concepts", /\/dashboard\?tab=concepts$/],
    ["/dashboard?tab=review", /\/dashboard\/review$/],
    ["/dashboard/concepts", /\/dashboard\/concepts$/],
    ["/dashboard/concepts/ops/deploy", /\/dashboard\/concepts\/ops\/deploy$/],
    ["/dashboard/sources", /\/dashboard\?tab=files$/],
    ["/dashboard/billing", /\/dashboard\/billing$/],
    ["/dashboard/account", /\/dashboard\/account$/],
  ] as const) {
    await app.open(from);
    await expect(browser).toHaveURL(to, { timeout: 15_000 });
  }
});

for (const [path, title] of [
  ["/sign-in", "Welcome back"],
  ["/sign-up", "Create your account"],
  ["/reset-password", "Reset your password"],
] as const) {
  test(`${path} names itself in a heading`, async ({ app, screen }) => {
    await app.open(path);
    await expect(screen.getByRole("heading", { level: 1 })).toHaveText(title);
  });
}
