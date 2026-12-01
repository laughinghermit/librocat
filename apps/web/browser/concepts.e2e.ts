/** The Library's Concepts tab: the timeline, typing and searching, its pages, and one concept opened in it. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { seedConcepts, signIn } from "./support.ts";

const concepts = [
  {
    type: "Note",
    id: "notes/token-refresh",
    title: "Token refresh",
    description: "Refresh tokens rotate on every use.",
    tags: ["auth"],
    body: "Refresh tokens rotate on every use, and a reused one revokes the whole family.",
  },
  {
    type: "Runbook",
    id: "runbooks/deploy",
    title: "Deploying the site",
    description: "Push to main and wait for the build.",
    tags: ["ops"],
    body: "Push to main. Vercel builds and runs convex deploy. Check the status page after.",
  },
];

test("the Library is the main screen: a timeline that narrows as you type, searches on Enter, and opens a row in place", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "concepts", "individual");
  await seedConcepts(who, concepts);
  // Nothing waits for the person: the Library opens on Concepts.
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/concepts$/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  await expect(screen.getByRole("link", /^Concepts 2/)).toHaveAttribute("aria-current", "page");
  await expect(screen.getByRole("link", /^Needs you 0/)).toBeVisible();
  // One list, under day headings, newest first.
  await expect(screen.getByRole("heading", "Today")).toBeVisible();
  await expect(screen.getByText("Token refresh", { visible: true })).toBeVisible();
  await expect(screen.getByText("Deploying the site", { visible: true })).toBeVisible();

  // Typing narrows the rows on screen at once, asking nothing.
  const search = screen.getByLabel("Search concepts");
  await search.fill("deploy");
  await expect(screen.getByText("Token refresh", { visible: true })).toBeHidden();
  await expect(screen.getByText("Deploying the site", { visible: true })).toBeVisible();
  await expect(browser).not.toHaveURL(/q=deploy/);
  // Enter searches the whole library (one request).
  await search.press("Enter");
  await expect(browser).toHaveURL(/q=deploy/);
  await expect(screen.getByText("Deploying the site", { visible: true })).toBeVisible();
  await expect(screen.getByText("Token refresh", { visible: true })).toBeHidden();

  await screen.getByRole("button", /Deploying the site/).tap();
  // It opens in place, and the address follows.
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/runbooks\/deploy/, { timeout: 30_000 });
  await expect(screen.getByText(/Vercel builds and runs convex deploy/)).toBeVisible();
  await expect(screen.getByText("Token refresh", { visible: true })).toBeHidden();
  // Concepts' own address, and an old one, are the same screen.
  await app.open("/dashboard/concepts?tab=concepts");
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  await expect(screen.getByText("Token refresh", { visible: true })).toBeVisible();
});

test("the timeline pages twenty rows at a time, and its order is in the Filter", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "concepts-pages", "individual");
  await seedConcepts(
    who,
    Array.from({ length: 25 }, (_, i) => ({
      type: "Note",
      id: `notes/n${String(i + 1).padStart(2, "0")}`,
      title: `Note ${String(i + 1).padStart(2, "0")}`,
    })),
  );
  await app.open("/dashboard/concepts");
  // Newest first: the last written leads, twenty a page.
  await expect(screen.getByRole("button", /Note 25/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 06/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 05/)).toBeHidden();
  await screen.getByRole("link", "2").tap();
  await expect(browser).toHaveURL(/page=2/);
  await expect(screen.getByRole("button", /Note 01/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 25/)).toBeHidden();
  // A concept opens in place on its page; its address is its own page, whose
  // way back returns to the list as it was left, on page 2.
  await screen.getByRole("button", /Note 03/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/notes\/n03/, { timeout: 30_000 });
  await app.open("/dashboard/concepts/notes/n03");
  await expect(screen.getByRole("heading", "Note 03", { level: 1 })).toBeVisible();
  await screen.getByRole("link", "Concepts").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\?page=2$/, { timeout: 20_000 });
  await expect(screen.getByRole("button", /Note 01/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 25/)).toBeHidden();
  await screen.getByRole("link", "1").tap();
  await expect(screen.getByRole("button", /Note 25/)).toBeVisible();
  // Oldest first, from the Filter: the first written leads.
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitemradio", "Oldest first").tap();
  await expect(browser).toHaveURL(/sort=oldest/);
  await expect(screen.getByRole("button", "Clear Oldest first")).toBeVisible({ timeout: 10_000 });
  await expect(screen.getByRole("button", /Note 01/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 25/)).toBeHidden();
});
