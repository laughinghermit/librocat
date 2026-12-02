/** The Library's Concepts tab: its shelves, a shelf, Recent, typing and searching, pages that fit the window, and one concept opened in it. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fitted, seedConcepts, signIn } from "./support.ts";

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

test("Concepts opens on its shelves: a shelf, its concept, back, and a search in the shelf", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "concepts-shelves", "individual");
  // Two shelves, and one concept filed on none: General.
  await seedConcepts(who, [...concepts, { type: "Note", id: "welcome", title: "Welcome" }]);
  await app.open("/dashboard/concepts");
  // The shelves, each with its count; no concept's row yet.
  await expect(screen.getByRole("link", /^notes\s*1 concept/)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("link", /^runbooks\s*1 concept/)).toBeVisible();
  await expect(screen.getByRole("link", /^General\s*1 concept/)).toBeVisible();
  await expect(screen.getByRole("link", "Shelves")).toHaveAttribute("aria-current", "page");
  await expect(screen.getByText("Deploying the site", { visible: true })).toBeHidden();
  // A shelf opens in place, under its breadcrumb, with its concepts only.
  await screen.getByRole("link", /^runbooks\s*1 concept/).tap();
  await expect(browser).toHaveURL(/shelf=runbooks/, { timeout: 20_000 });
  await expect(screen.getByRole("navigation", "Shelf")).toContainText("runbooks");
  await expect(screen.getByRole("button", /^Deploying the site/)).toBeVisible();
  await expect(screen.getByText("Token refresh", { visible: true })).toBeHidden();
  // Its concept opens in place; its Details name the shelf, a link back to it.
  await screen.getByRole("button", /^Deploying the site/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/runbooks\/deploy/, { timeout: 30_000 });
  await expect(screen.getByText(/Vercel builds and runs convex deploy/)).toBeVisible();
  // A search from a shelf stays in it, until its chip is pressed.
  await app.open("/dashboard/concepts?shelf=runbooks");
  const search = screen.getByLabel("Search or ask Libro");
  await search.fill("refresh");
  await search.press("Enter");
  await expect(browser).toHaveURL(/q=refresh/);
  await expect(browser).toHaveURL(/shelf=runbooks/);
  await expect(screen.getByText("Token refresh", { visible: true })).toBeHidden();
  await screen.getByRole("button", "in runbooks, remove").tap();
  await expect(browser).not.toHaveURL(/shelf=/, { timeout: 20_000 });
  await expect(screen.getByText("Token refresh", { visible: true })).toBeVisible({
    timeout: 20_000,
  });
  // One click back to the shelves; General holds what's filed on none.
  await app.open("/dashboard/concepts?shelf=runbooks");
  await screen.getByRole("link", "Shelves").tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts$/, { timeout: 20_000 });
  await screen.getByRole("link", /^General\s*1 concept/).tap();
  await expect(screen.getByRole("button", /^Welcome/)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByText("Deploying the site", { visible: true })).toBeHidden();
});

test("Recent is the timeline: it narrows as you type, searches on Enter, and opens a row in place", async ({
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
  // Two shelves: Concepts opens on them. Recent is every concept, newest
  // first; a list this short keeps its day headings.
  await expect(screen.getByRole("link", /^runbooks\s*1 concept/)).toBeVisible();
  await screen.getByRole("link", "Recent").tap();
  await expect(browser).toHaveURL(/view=recent/, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Today")).toBeVisible();
  await expect(screen.getByText("Token refresh", { visible: true })).toBeVisible();
  await expect(screen.getByText("Deploying the site", { visible: true })).toBeVisible();

  // Typing narrows the rows on screen at once, asking nothing.
  const search = screen.getByLabel("Search or ask Libro");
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
  await expect(screen.getByRole("link", /^notes\s*1 concept/)).toBeVisible();
});

test("the list fits the window at two heights, pages in place, and its order is in the Filter", async ({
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
  // One shelf: its concepts at once, newest first, no switch.
  await expect(screen.getByRole("button", /Note 25/)).toBeVisible();
  await expect(screen.getByRole("link", "Recent")).toBeHidden();
  // As many rows as the window holds, the page numbers on its last line: no scrolling.
  const short = await browser.evaluate(fitted);
  expect(short.rows).toBeGreaterThanOrEqual(5);
  expect(short.rows).toBeLessThan(25);
  expect(short.over).toBe(0);
  expect(short.foot).toBeGreaterThanOrEqual(0);
  // A taller window holds more, and still doesn't scroll.
  await browser.setViewport({ width: 1280, height: 1080 });
  await expect(
    screen.getByRole("button", new RegExp(`Note ${String(25 - short.rows).padStart(2, "0")}`)),
  ).toBeVisible({ timeout: 10_000 });
  const tall = await browser.evaluate(fitted);
  expect(tall.rows).toBeGreaterThan(short.rows);
  expect(tall.over).toBe(0);
  await browser.setViewport({ width: 1280, height: 800 });
  await expect(
    screen.getByRole("button", new RegExp(`Note ${String(25 - short.rows).padStart(2, "0")}`)),
  ).toBeHidden({ timeout: 10_000 });
  const last = String(Math.ceil(25 / short.rows));
  // Where the title, the tabs and the search sit on the page: paging and
  // coming back never move them.
  const chrome = () =>
    browser.evaluate(() =>
      ["main h1", 'nav[aria-label="Library"]', 'input[aria-label="Search or ask Libro"]']
        .map((s) => {
          const r = document.querySelector(s)?.getBoundingClientRect();
          return r
            ? `${Math.round(r.x)},${Math.round(r.y + window.scrollY)},${Math.round(r.width)}`
            : "none";
        })
        .join(" "),
    );
  const still = await chrome();
  await screen.getByRole("link", last).tap();
  await expect(browser).toHaveURL(new RegExp(`page=${last}`));
  await expect(screen.getByRole("button", /Note 01/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 25/)).toBeHidden();
  expect(await chrome()).toBe(still);
  // A new page starts at the top of its list: its first row is on screen.
  const firstRowTop = await browser.evaluate(
    () => document.querySelector('[data-slot="library-row"]')?.getBoundingClientRect().top ?? -1,
  );
  expect(firstRowTop).toBeGreaterThanOrEqual(0);
  // A concept opens in place on its page; its address is its own page, whose
  // way back returns to the list as it was left, on its last page.
  await screen.getByRole("button", /Note 01/).tap();
  await expect(browser).toHaveURL(/\/dashboard\/concepts\/notes\/n01/, { timeout: 30_000 });
  await app.open("/dashboard/concepts/notes/n01");
  await expect(screen.getByRole("heading", "Note 01", { level: 1 })).toBeVisible();
  await screen.getByRole("link", "Concepts").tap();
  await expect(browser).toHaveURL(new RegExp(`/dashboard/concepts\\?page=${last}$`), {
    timeout: 20_000,
  });
  await expect(screen.getByRole("button", /Note 01/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 25/)).toBeHidden();
  expect(await chrome()).toBe(still);
  await screen.getByRole("link", "1").tap();
  await expect(screen.getByRole("button", /Note 25/)).toBeVisible();
  // Oldest first, from the Filter's Order: the first written leads.
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Order").tap();
  await screen.getByRole("menuitemradio", "Oldest first").tap();
  await expect(browser).toHaveURL(/sort=oldest/);
  // The order shows once, in the Filter, and isn't a filter: it has no chip.
  await browser.keyboard.press("Escape");
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("button", /, remove$/)).toBeHidden();
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Order").tap();
  await expect(screen.getByRole("menuitemradio", "Oldest first")).toHaveAttribute(
    "aria-checked",
    "true",
    { timeout: 10_000 },
  );
  await browser.keyboard.press("Escape");
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("button", /Note 01/)).toBeVisible();
  await expect(screen.getByRole("button", /Note 25/)).toBeHidden();
});

test("a question in the search is asked of Libro: its answer over the other word matches", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "concepts-ask", "individual");
  // The stack's fake Jev says a concept answers when its title says "jev" (tests/fake-gateway.ts).
  await seedConcepts(who, [
    {
      type: "Note",
      id: "ops/rotate",
      title: "Rotating keys (jev)",
      description: "How to rotate the signing key.",
      body: "Create a new signing key, deploy it, then retire the old signing key.",
    },
    {
      type: "Note",
      id: "ops/key-storage",
      title: "Signing key storage",
      description: "Where the signing key is kept.",
      body: "The signing key is kept in the vault.",
    },
    { type: "Note", id: "welcome", title: "Welcome" },
  ]);
  await app.open("/dashboard/concepts");
  const search = screen.getByLabel("Search or ask Libro");
  // Keywords are a word search: Libro isn't asked.
  await search.fill("signing");
  await search.press("Enter");
  await expect(browser).toHaveURL(/q=signing/, { timeout: 20_000 });
  await expect(screen.getByRole("button", /^Rotating keys/)).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("region", "Libro's answer")).toBeHidden();
  // A question, on Enter: the concept that answers, its passage, and how sure Libro is.
  await search.fill("How do we rotate the signing key?");
  await expect(screen.getByRole("region", "Libro's answer")).toBeHidden();
  await search.press("Enter");
  const answer = screen.getByRole("region", "Libro's answer");
  await expect(answer).toBeVisible({ timeout: 30_000 });
  await expect(answer).toContainText("Rotating keys (jev)");
  await expect(answer).toContainText("retire the old signing key");
  await expect(screen.getByText(/Libro is \d+% sure/)).toBeVisible();
  // The address takes the question, and the other word matches list under the
  // answer: the concept that answers is in it, not a row again.
  await expect(browser).toHaveURL(/q=How/);
  await expect(screen.getByRole("button", /^Signing key storage/)).toBeVisible();
  await expect(screen.getByRole("button", /^Rotating keys/)).toBeHidden();
});
