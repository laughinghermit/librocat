/**
 * The main screen, the Library: a new library's one step (Connect an agent,
 * in a panel over it), moving around without a reload or a grey flash, and
 * Needs you: a chip per kind of thing waiting, and a decision that keeps
 * the screen.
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
  // Nothing waits, and no timeline yet: one sentence and one button.
  await expect(screen.getByRole("heading", "Needs you")).toBeHidden();
  await expect(screen.getByText(/^Connect your first agent\./)).toBeVisible();
  await expect(screen.getByLabel("Search your library")).toBeHidden();
  await expect(screen.getByText(/^Free plan\. 0 of 1,000 concepts/)).toBeVisible();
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
  await app.open("/dashboard");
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
  // Every request answers 400ms later, as on a slow network.
  await browser.route(/localhost/, async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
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

test("Needs you filters by kind, and Dismiss takes the row away", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "home-queue", "individual");
  await seedConcepts(who, [{ type: "Note", id: "notes/hello", title: "Hello" }]);
  await askUnanswered(who, "zebra crossing rules");
  // Needs you is a page of its own, out of the bar: the Library's foot opens it
  // (a question with no answer isn't one of the pinned rows).
  await app.open("/dashboard");
  await screen.getByRole("link", "Everything that needs you").tap();
  await expect(browser).toHaveURL(/\/dashboard\/review/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Needs you")).toBeVisible();
  await expect(screen.getByRole("link", "Library")).toHaveAttribute("aria-current", "page");
  // Three groups, one click: what the library is missing.
  await screen.getByRole("button", /^Missing/).tap();
  await expect(screen.getByText("zebra crossing rules")).toBeVisible();
  await expect(screen.getByText("Missing", { exact: true }).first()).toBeVisible();
  // Its date, the list's order: when it was last asked.
  await expect(screen.getByText(/^Last asked \w{3} \d+/)).toBeVisible();
  await screen.getByRole("button", "Dismiss").tap();
  await expect(screen.getByText("All clear")).toBeVisible({ timeout: 20_000 });
});
