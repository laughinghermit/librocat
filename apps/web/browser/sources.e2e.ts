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

test("a library attaches a PDF and sees its pages; a recording is refused, with what to keep instead", async ({
  app,
  screen,
  browser,
}) => {
  await signIn(browser, "sources-pdf", "individual");
  await app.open("/dashboard");
  // The picker works once the page is live: it then puts the tab it opened on in the address.
  await expect(browser).toHaveURL(/\/dashboard\/concepts/);
  // The picker's input is hidden behind Add › Attach files.
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/one-page.pdf"]);
  await expect(browser).toHaveURL(/\/dashboard\/sources\//, { timeout: 30_000 });
  await expect(screen.getByRole("tab", "Preview")).toHaveAttribute("aria-selected", "true", {
    timeout: 30_000,
  });
  await expect(screen.getByText("1 page")).toBeVisible({ timeout: 30_000 });

  // The PDF waits in Needs you for a concept to cite it: back on Concepts' own address.
  await app.open("/dashboard/concepts");
  await expect(browser).toHaveURL(/\/dashboard\/concepts/);
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/memo.mp3"]);
  await expect(screen.getByText(/for a recording, its transcript/)).toBeVisible({
    timeout: 20_000,
  });
});

test("the type is in the Filter: a chip says it, Clear unticks it, and an old link still filters", {
  session: "library",
}, async ({ app, screen, browser }) => {
  await app.open("/dashboard/concepts");
  // No tag filter: search finds tags.
  await expect(screen.getByRole("button", "Tag")).toBeHidden();
  // The library opens on its shelves; a filter lists the concepts it keeps.
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Type").tap();
  await screen.getByRole("menuitemcheckbox", /^Decisions/).tap();
  await expect(browser).toHaveURL(/kind=decision/);
  await browser.keyboard.press("Escape");
  await browser.keyboard.press("Escape");
  await expect(screen.getByText("We use pnpm", { visible: true })).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByRole("button", /Token refresh/)).toBeHidden();
  // The filter in use is a chip beside the button; Clear, at the menu's foot, unticks it.
  await expect(screen.getByRole("button", "Decisions, remove")).toBeVisible();
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Clear").tap();
  await expect(browser).not.toHaveURL(/kind=/);
  await expect(screen.getByText("Token refresh", { visible: true })).toBeVisible({
    timeout: 20_000,
  });
  // A Runbook written by an agent is a Note.
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Type").tap();
  await screen.getByRole("menuitemcheckbox", /^Notes/).tap();
  await expect(browser).toHaveURL(/kind=note/);
  await browser.keyboard.press("Escape");
  await browser.keyboard.press("Escape");
  await expect(screen.getByText("Deploying the site", { visible: true })).toBeVisible({
    timeout: 20_000,
  });
  await expect(screen.getByText("We use pnpm", { visible: true })).toBeHidden();
  // An older link's one type is a kind, ticked in the Filter.
  await app.open("/dashboard/concepts?type=Decision");
  await expect(screen.getByRole("button", "Decisions, remove")).toBeVisible({ timeout: 20_000 });
  await expect(screen.getByText("We use pnpm", { visible: true })).toBeVisible();
  await expect(screen.getByRole("button", /Token refresh/)).toBeHidden();
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Type").tap();
  await expect(screen.getByRole("menuitemcheckbox", /^Decisions/)).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("Files' Filter: tick two kinds, the rows narrow, each a chip, and Clear", async ({
  app,
  screen,
  browser,
}) => {
  const who = await signIn(browser, "files-kinds", "individual");
  // A text an agent added (a File), then a Markdown file and a PDF, attached.
  await seedSources(who, ["Seeded by an agent"]);
  await app.open("/dashboard?tab=files");
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/notes.md"]);
  await expect(browser).toHaveURL(/\/dashboard\/sources\//, { timeout: 30_000 });
  await app.open("/dashboard?tab=files");
  await expect(browser.locator('input[type="file"]')).toHaveCount(1);
  await browser.locator('input[type="file"]').setInputFiles(["browser/fixtures/one-page.pdf"]);
  await expect(browser).toHaveURL(/\/dashboard\/sources\//, { timeout: 30_000 });
  await app.open("/dashboard?tab=files");
  await expect(screen.getByRole("link", /^Files 3/)).toHaveAttribute("aria-current", "page", {
    timeout: 20_000,
  });
  await expect(screen.getByText("Seeded by an agent", { visible: true })).toBeVisible();
  await expect(screen.getByText(/notes\.md/, { visible: true }).first()).toBeVisible();
  // Two kinds, ticked in turn: the menu stays open, and the rows narrow at once.
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Kind").tap();
  await screen.getByRole("menuitemcheckbox", /^PDF$/).tap();
  await screen.getByRole("menuitemcheckbox", /^File$/).tap();
  await expect(browser).toHaveURL(/kind=pdf,file/);
  await browser.keyboard.press("Escape");
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("button", "PDF, remove")).toBeVisible();
  await expect(screen.getByRole("button", "File, remove")).toBeVisible();
  await expect(screen.getByText("Seeded by an agent", { visible: true })).toBeVisible();
  await expect(screen.getByText(/notes\.md/, { visible: true })).toBeHidden();
  // Clear, at the menu's foot: every kind again.
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Clear").tap();
  await expect(browser).not.toHaveURL(/kind=/);
  await expect(screen.getByRole("button", "PDF, remove")).toBeHidden();
  await expect(screen.getByText(/notes\.md/, { visible: true }).first()).toBeVisible();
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
  // A Markdown file has one view: its text, formatted, once it's read.
  await expect(screen.getByRole("heading", "Release checklist")).toBeVisible({ timeout: 30_000 });
  // No concept cites it yet, and an agent is connected (it seeded the
  // library): the page says it waits for the agent, with no prompt to carry.
  await expect(screen.getByText(/^None yet\. It's waiting for your agent/)).toBeVisible();
  await expect(screen.getByRole("button", "Copy prompt")).toBeHidden();
  // From Concepts, the Files tab, in place.
  await app.open("/dashboard/concepts");
  await screen.getByRole("link", /^Files \d/).tap();
  await expect(browser).toHaveURL(/tab=files/);
  await expect(screen.getByText(/notes\.md/, { visible: true }).first()).toBeVisible();
  // Show concepts or files is gone from the Filter: the tabs say it.
  await screen.getByRole("button", "Filter").tap();
  await expect(screen.getByRole("menuitemradio", /^Concepts/)).toBeHidden();
  await screen.getByRole("menuitem", "Order").tap();
  await expect(screen.getByRole("menuitemradio", "Oldest first")).toBeVisible();
  await browser.keyboard.press("Escape");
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
  // Twenty-one files, added in turn: more than a window holds.
  await seedSources(
    who,
    Array.from({ length: 21 }, (_, i) => `File ${String(i + 1).padStart(2, "0")}`),
  );
  await app.open("/dashboard?tab=files");
  await expect(screen.getByRole("link", /^Files 21/)).toHaveAttribute("aria-current", "page");
  await expect(screen.getByText("File 21", { visible: true })).toBeVisible({ timeout: 10_000 });
  await expect(screen.getByText("File 01", { visible: true })).toBeHidden();
  await screen.getByRole("button", "Filter").tap();
  await screen.getByRole("menuitem", "Order").tap();
  await screen.getByRole("menuitemradio", "Oldest first").tap();
  // The menu stays open while choosing.
  await browser.keyboard.press("Escape");
  await browser.keyboard.press("Escape");
  await expect(browser).toHaveURL(/sort=oldest/);
  await expect(browser).toHaveURL(/tab=files/);
  await expect(screen.getByText("File 01", { visible: true })).toBeVisible({ timeout: 10_000 });
  await expect(screen.getByText("File 21", { visible: true })).toBeHidden();
});
