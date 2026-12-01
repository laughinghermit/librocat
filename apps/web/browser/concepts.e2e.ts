/** The Library, the main screen: the timeline, typing and searching, and one concept opened in it. */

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
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  // No tabs: one list, under day headings, newest first.
  await expect(screen.getByRole("tab")).toBeHidden();
  await expect(screen.getByRole("heading", "Today")).toBeVisible();
  await expect(screen.getByText("Token refresh")).toBeVisible();
  await expect(screen.getByText("Deploying the site")).toBeVisible();

  // Typing narrows the rows on screen at once, asking nothing.
  const search = screen.getByLabel("Search your library");
  await search.fill("deploy");
  await expect(screen.getByText("Token refresh")).toBeHidden();
  await expect(screen.getByText("Deploying the site")).toBeVisible();
  await expect(browser).not.toHaveURL(/q=deploy/);
  // Enter searches the whole library (one request).
  await search.press("Enter");
  await expect(browser).toHaveURL(/q=deploy/);
  await expect(screen.getByText("Deploying the site")).toBeVisible();
  await expect(screen.getByText("Token refresh")).toBeHidden();

  await screen.getByRole("button", /Deploying the site/).tap();
  // It opens in place, and the address follows.
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/runbooks\/deploy/, { timeout: 30_000 });
  await expect(screen.getByText(/Vercel builds and runs convex deploy/)).toBeVisible();
  await expect(screen.getByText("Token refresh")).toBeHidden();
  // The old list address is the same screen.
  await app.open("/dashboard/concepts");
  await expect(screen.getByRole("heading", "Library", { level: 1 })).toBeVisible();
  await expect(screen.getByText("Token refresh")).toBeVisible();
});

test("the timeline shows twenty rows, and Load earlier adds the rest in place", async ({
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
  await app.open("/dashboard");
  // Newest first: the last written leads, twenty at first.
  await expect(screen.getByRole("button", /Note 25/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 06/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 05/)).toBeHidden();
  await screen.getByRole("button", "Load earlier").tap();
  await expect(screen.getByRole("button", /Note 01/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 25/)).toBeVisible();
  // Oldest first, from the Filter: the first written leads.
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitemradio", "Oldest first").tap();
  await expect(browser).toHaveURL(/sort=oldest/);
  await expect(screen.getByRole("button", "Clear Oldest first")).toBeVisible({ timeout: 10_000 });
  await expect(screen.getByRole("button", /Note 01/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 25/)).toBeHidden();
});
