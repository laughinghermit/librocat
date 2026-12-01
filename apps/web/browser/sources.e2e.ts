/** The Library's files: saving a link, attaching a file and a PDF, each landing on its own page, refusing a recording, and the Files tab. */

import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { seedSources, signIn, site } from "./support.ts";

test("a paid library saves a link, and lands on its page", async ({ app, screen, browser }) => {
  await signIn(browser, "sources-link", "individual");
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", "Library")).toBeVisible();
  await screen.getByRole("button", "Add").tap();
  await screen.getByRole("menuitem", "Save a link").tap();
  // A page of this site, not the internet's: the test deployment fetches
  // local addresses (LIBROCAT_FETCH_PRIVATE), and nothing outside can fail it.
  await screen.getByLabel("A page's URL").fill(`${site}/about`);
  await screen.getByRole("button", "Save link").tap();
  await expect(browser).toHaveURL(/\/dashboard\/sources\//, { timeout: 20_000 });
  await expect(screen.getByRole("heading", "About | librocat").first()).toBeVisible();
});

test("a library attaches a text file, and lands on its page", async ({ app, screen, browser }) => {
  await signIn(browser, "sources-file", "individual");
  await app.open("/dashboard");
  // The picker works once the page is live: it then puts the tab it opened on in the address.
  await expect(browser).toHaveURL(/\/dashboard\/concepts/);
  // The picker's input is hidden behind Add › Attach files.
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/notes.md"]);
  await expect(browser).toHaveURL(/\/dashboard\/sources\//, { timeout: 30_000 });
  // A Markdown file has one view: its text, formatted, once it's read.
  await expect(screen.getByRole("heading", "Release checklist")).toBeVisible({ timeout: 30_000 });
  // No concept cites it yet: the page says what to ask an agent.
  await expect(screen.getByText("None yet. Ask your agent:")).toBeVisible();
  await expect(screen.getByRole("button", "Copy prompt")).toBeVisible();
});

test("a library attaches a PDF and sees its pages", async ({ app, screen, browser }) => {
  await signIn(browser, "sources-pdf", "individual");
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/concepts/);
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/one-page.pdf"]);
  await expect(browser).toHaveURL(/\/dashboard\/sources\//, { timeout: 30_000 });
  await expect(screen.getByRole("tab", "Preview")).toHaveAttribute("aria-selected", "true", {
    timeout: 30_000,
  });
  await expect(screen.getByText("1 page")).toBeVisible({ timeout: 30_000 });
});

test("a recording is refused, with what to keep instead", async ({ app, screen, browser }) => {
  await signIn(browser, "sources-audio", "individual");
  await app.open("/dashboard");
  await expect(browser).toHaveURL(/\/dashboard\/concepts/);
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/memo.mp3"]);
  await expect(screen.getByText(/for a recording, its transcript/)).toBeVisible({
    timeout: 20_000,
  });
});

test("the type is in the Filter, and its chip clears it", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  // No tag filter: search finds tags.
  await expect(screen.getByRole("button", "Tag")).toBeHidden();
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitemradio", /^Decisions/).tap();
  await expect(browser).toHaveURL(/type=Decision/);
  await expect(screen.getByText("We use pnpm", { visible: true })).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("button", /Token refresh/)).toBeHidden();
  // The filter in use shows as a chip under the search: one click clears it.
  await screen.getByRole("button", "Clear Decisions").tap();
  await expect(browser).not.toHaveURL(/type=/);
  await expect(screen.getByText("Token refresh", { visible: true })).toBeVisible({
    timeout: 20_000,
  });
  // A Runbook written by an agent is a Note.
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitemradio", /^Notes/).tap();
  await expect(browser).toHaveURL(/type=Note/);
  await expect(screen.getByText("Deploying the site", { visible: true })).toBeVisible({
    timeout: 20_000,
  });
  await expect(screen.getByText("We use pnpm", { visible: true })).toBeHidden();
});

test("Files is a tab: its own search narrows the files, and one opens", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard?tab=files");
  await expect(screen.getByRole("link", /^Files \d/)).toHaveAttribute("aria-current", "page");
  await expect(screen.getByLabel("Search files")).toBeVisible();
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/notes.md"]);
  await expect(browser).toHaveURL(/\/dashboard\/sources\//, { timeout: 30_000 });
  // From Concepts, the Files tab, in place.
  await app.open("/dashboard/concepts");
  await screen.getByRole("link", /^Files \d/).tap();
  await expect(browser).toHaveURL(/tab=files/);
  await expect(screen.getByText(/notes\.md/, { visible: true }).first()).toBeVisible();
  // Show concepts or files is gone from the Filter: the tabs say it.
  await screen.getByRole("button", "Filter").tap();
  await expect(screen.getByRole("menuitemradio", /^Concepts/)).toBeHidden();
  await expect(screen.getByRole("menuitemradio", "Oldest first")).toBeVisible();
  await browser.keyboard.press("Escape");
  await screen.getByLabel("Search files").fill("notes.md");
  await screen
    .getByRole("link", /Release checklist|notes/)
    .first()
    .tap();
  await expect(browser).toHaveURL(/\/dashboard\/sources\//);
  // Back from a file is the Library's Files tab.
  await expect(screen.getByRole("link", "Files")).toHaveAttribute("href", "/dashboard?tab=files");
  await screen.getByRole("link", "Files").tap();
  await expect(screen.getByRole("link", /^Files \d/)).toHaveAttribute("aria-current", "page", {
    timeout: 20_000,
  });
  // As it was left: its search still typed.
  await expect(screen.getByLabel("Search files")).toHaveValue("notes.md");
});

test("Files flip to oldest first, and the address keeps it", async ({ app, screen, browser }) => {
  const who = await signIn(browser, "files-sort", "individual");
  // Twenty-one files, added in turn: twenty a page, as every Library tab.
  await seedSources(
    who,
    Array.from({ length: 21 }, (_, i) => `File ${String(i + 1).padStart(2, "0")}`),
  );
  await app.open("/dashboard?tab=files");
  await expect(screen.getByRole("link", /^Files 21/)).toHaveAttribute("aria-current", "page");
  await expect(screen.getByText("File 21", { visible: true })).toBeVisible({ timeout: 10_000 });
  await expect(screen.getByText("File 01", { visible: true })).toBeHidden();
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitemradio", "Oldest first").tap();
  await expect(browser).toHaveURL(/sort=oldest/);
  await expect(browser).toHaveURL(/tab=files/);
  await expect(screen.getByText("File 01", { visible: true })).toBeVisible({ timeout: 10_000 });
  await expect(screen.getByText("File 21", { visible: true })).toBeHidden();
});
